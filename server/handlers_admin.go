package main

import "net/http"

// GET /api/admin/showrooms?approved=0|1  (ادمین؛ پیش‌فرض همه را نشان می‌دهد)
func (s *Server) handleAdminListShowrooms(w http.ResponseWriter, r *http.Request) {
	q := `SELECT ` + showroomSelectCols + ` FROM showrooms sh WHERE 1=1`
	args := []any{}
	if v := r.URL.Query().Get("approved"); v != "" {
		q += ` AND sh.approved = ?`
		args = append(args, v)
	}
	q += ` ORDER BY sh.created_at DESC`
	rows, err := s.DB.Query(q, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در خواندن نمایشگاه‌ها")
		return
	}
	defer rows.Close()
	list := []Showroom{}
	for rows.Next() {
		sh, err := scanShowroomRow(rows)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "خطا در خواندن نمایشگاه‌ها")
			return
		}
		list = append(list, sh)
	}
	writeJSON(w, http.StatusOK, list)
}

// PATCH /api/admin/showrooms/{id}  { "approved": true/false }
func (s *Server) handleAdminSetShowroomApproval(w http.ResponseWriter, r *http.Request, id int64) {
	var body struct {
		Approved bool `json:"approved"`
	}
	if err := readJSON(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات نامعتبر است")
		return
	}
	if _, err := s.DB.Exec(`UPDATE showrooms SET approved = ? WHERE id = ?`, boolToInt(body.Approved), id); err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در بروزرسانی")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// GET /api/admin/overview  — آمار کلی برای داشبورد ادمین
func (s *Server) handleAdminOverview(w http.ResponseWriter, r *http.Request) {
	var users, showrooms, pendingShowrooms, cars, leadsNew int
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&users)
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM showrooms WHERE approved = 1`).Scan(&showrooms)
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM showrooms WHERE approved = 0`).Scan(&pendingShowrooms)
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM cars WHERE status = 'available'`).Scan(&cars)
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM leads WHERE status = 'new'`).Scan(&leadsNew)

	writeJSON(w, http.StatusOK, map[string]int{
		"users":              users,
		"approvedShowrooms":  showrooms,
		"pendingShowrooms":   pendingShowrooms,
		"availableCars":      cars,
		"newLeads":           leadsNew,
	})
}
