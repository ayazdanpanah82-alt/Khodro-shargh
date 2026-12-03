package main

import (
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func readJSON(r *http.Request, v any) error {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	return dec.Decode(v)
}

var phoneRe = regexp.MustCompile(`^09\d{9}$`)

func normalizePhone(p string) string {
	p = strings.TrimSpace(p)
	p = strings.ReplaceAll(p, " ", "")
	p = strings.ReplaceAll(p, "-", "")
	// تبدیل ارقام فارسی/عربی به انگلیسی
	repl := strings.NewReplacer(
		"۰", "0", "۱", "1", "۲", "2", "۳", "3", "۴", "4", "۵", "5", "۶", "6", "۷", "7", "۸", "8", "۹", "9",
		"٠", "0", "١", "1", "٢", "2", "٣", "3", "٤", "4", "٥", "5", "٦", "6", "٧", "7", "٨", "8", "٩", "9",
	)
	p = repl.Replace(p)
	if strings.HasPrefix(p, "+98") {
		p = "0" + p[3:]
	} else if strings.HasPrefix(p, "98") && len(p) == 12 {
		p = "0" + p[2:]
	}
	return p
}

func validPhone(p string) bool {
	return phoneRe.MatchString(p)
}
