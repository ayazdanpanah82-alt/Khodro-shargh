package main

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
)

type registerReq struct {
	Phone    string `json:"phone"`
	Name     string `json:"name"`
	Password string `json:"password"`
	// role درخواستی: user (خریدار عادی) یا showroom (نمایندهٔ نمایشگاه)
	Role string `json:"role"`
}

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req registerReq
	if err := readJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	phone := normalizePhone(req.Phone)
	if !validPhone(phone) {
		writeErr(w, http.StatusBadRequest, "شماره موبایل معتبر نیست")
		return
	}
	if len(req.Password) < 6 {
		writeErr(w, http.StatusBadRequest, "رمز عبور باید حداقل ۶ کاراکتر باشد")
		return
	}
	role := strings.TrimSpace(req.Role)
	if role != "showroom" {
		role = "user"
	}
	hash, err := hashPassword(req.Password)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطای داخلی")
		return
	}
	name := strings.TrimSpace(req.Name)

	res, err := s.DB.Exec(
		`INSERT INTO users (phone, name, password, role) VALUES (?, ?, ?, ?)`,
		phone, name, hash, role,
	)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			writeErr(w, http.StatusConflict, "این شماره قبلاً ثبت‌نام کرده است")
			return
		}
		writeErr(w, http.StatusInternalServerError, "خطا در ثبت‌نام")
		return
	}
	userID, _ := res.LastInsertId()

	token, err := s.createSession(userID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در ایجاد نشست")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"token": token,
		"user":  User{ID: userID, Phone: phone, Name: name, Role: role},
	})
}

type loginReq struct {
	Phone    string `json:"phone"`
	Password string `json:"password"`
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req loginReq
	if err := readJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	phone := normalizePhone(req.Phone)

	row := s.DB.QueryRow(`SELECT id, phone, name, password, role FROM users WHERE phone = ?`, phone)
	var u User
	var hash string
	if err := row.Scan(&u.ID, &u.Phone, &u.Name, &hash, &u.Role); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeErr(w, http.StatusUnauthorized, "شماره یا رمز عبور اشتباه است")
			return
		}
		writeErr(w, http.StatusInternalServerError, "خطای داخلی")
		return
	}
	if !checkPassword(hash, req.Password) {
		writeErr(w, http.StatusUnauthorized, "شماره یا رمز عبور اشتباه است")
		return
	}

	token, err := s.createSession(u.ID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در ایجاد نشست")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": u})
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	token := bearerToken(r)
	if token != "" {
		_, _ = s.DB.Exec(`DELETE FROM sessions WHERE token = ?`, token)
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	u := userFromCtx(r.Context())
	resp := map[string]any{"user": u}

	if u.Role == "showroom" {
		row := s.DB.QueryRow(`SELECT `+showroomSelectCols+` FROM showrooms sh WHERE sh.owner_id = ?`, u.ID)
		sh, err := scanShowroomRow(row)
		if err == nil {
			resp["showroom"] = sh
		}
	}
	writeJSON(w, http.StatusOK, resp)
}
