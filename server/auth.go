package main

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const sessionTTL = 30 * 24 * time.Hour // یک ماه

func hashPassword(pw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	return string(b), err
}

func checkPassword(hash, pw string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw)) == nil
}

func newToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func (s *Server) createSession(userID int64) (string, error) {
	token, err := newToken()
	if err != nil {
		return "", err
	}
	_, err = s.DB.Exec(
		`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`,
		token, userID, time.Now().Add(sessionTTL).UTC().Format(time.RFC3339),
	)
	if err != nil {
		return "", err
	}
	return token, nil
}

var errNoAuth = errors.New("unauthorized")

func (s *Server) userFromRequest(r *http.Request) (*User, error) {
	token := bearerToken(r)
	if token == "" {
		return nil, errNoAuth
	}
	row := s.DB.QueryRow(`
		SELECT u.id, u.phone, u.name, u.role
		FROM sessions se JOIN users u ON u.id = se.user_id
		WHERE se.token = ? AND se.expires_at > ?`,
		token, time.Now().UTC().Format(time.RFC3339),
	)
	var u User
	if err := row.Scan(&u.ID, &u.Phone, &u.Name, &u.Role); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, errNoAuth
		}
		return nil, err
	}
	return &u, nil
}

func bearerToken(r *http.Request) string {
	h := r.Header.Get("Authorization")
	const p = "Bearer "
	if len(h) > len(p) && h[:len(p)] == p {
		return h[len(p):]
	}
	return ""
}

// requireAuth یک هندلر را پشت نیاز به ورود قرار می‌دهد و کاربر را به context می‌فرستد
func (s *Server) requireAuth(roles ...string) func(http.HandlerFunc) http.HandlerFunc {
	allowed := map[string]bool{}
	for _, r := range roles {
		allowed[r] = true
	}
	return func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			u, err := s.userFromRequest(r)
			if err != nil {
				writeErr(w, http.StatusUnauthorized, "ابتدا وارد حساب کاربری شوید")
				return
			}
			if len(allowed) > 0 && !allowed[u.Role] {
				writeErr(w, http.StatusForbidden, "دسترسی مجاز نیست")
				return
			}
			ctx := withUser(r.Context(), u)
			next(w, r.WithContext(ctx))
		}
	}
}
