package main

import (
	"encoding/json"
	"net/http"
	"strings"
)

type leadReq struct {
	Kind    string         `json:"kind"` // sell | request | partner | inquiry
	Name    string         `json:"name"`
	Phone   string         `json:"phone"`
	CarID   *int64         `json:"carId,omitempty"`
	Payload map[string]any `json:"payload"`
}

var validLeadKinds = map[string]bool{"sell": true, "request": true, "partner": true, "inquiry": true}

// POST /api/leads  — عمومی؛ فرم‌های «ثبت آگهی/خرید سفارشی/همکاری/استعلام» از سایت اینجا ذخیره می‌شوند
func (s *Server) handleCreateLead(w http.ResponseWriter, r *http.Request) {
	var req leadReq
	if err := readJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	if !validLeadKinds[req.Kind] {
		writeErr(w, http.StatusBadRequest, "نوع درخواست نامعتبر است")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Phone = normalizePhone(req.Phone)
	if req.Phone == "" {
		writeErr(w, http.StatusBadRequest, "شماره تماس الزامی است")
		return
	}
	payloadJSON, _ := json.Marshal(req.Payload)

	res, err := s.DB.Exec(
		`INSERT INTO leads (kind, name, phone, payload, car_id) VALUES (?, ?, ?, ?, ?)`,
		req.Kind, req.Name, req.Phone, string(payloadJSON), req.CarID,
	)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در ثبت درخواست")
		return
	}
	id, _ := res.LastInsertId()
	writeJSON(w, http.StatusCreated, map[string]any{"id": id, "message": "درخواست شما ثبت شد؛ به‌زودی با شما تماس می‌گیریم"})
}

// GET /api/admin/leads?kind=&status=   (ادمین)
func (s *Server) handleAdminListLeads(w http.ResponseWriter, r *http.Request) {
	where := []string{"1=1"}
	args := []any{}
	if v := r.URL.Query().Get("kind"); v != "" {
		where = append(where, "kind = ?")
		args = append(args, v)
	}
	if v := r.URL.Query().Get("status"); v != "" {
		where = append(where, "status = ?")
		args = append(args, v)
	}
	rows, err := s.DB.Query(`SELECT id, kind, name, phone, payload, car_id, status, created_at FROM leads WHERE `+
		strings.Join(where, " AND ")+` ORDER BY created_at DESC LIMIT 300`, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در خواندن درخواست‌ها")
		return
	}
	defer rows.Close()
	list := []Lead{}
	for rows.Next() {
		var l Lead
		var carID *int64
		if err := rows.Scan(&l.ID, &l.Kind, &l.Name, &l.Phone, &l.Payload, &carID, &l.Status, &l.CreatedAt); err != nil {
			writeErr(w, http.StatusInternalServerError, "خطا در خواندن درخواست‌ها")
			return
		}
		l.CarID = carID
		list = append(list, l)
	}
	writeJSON(w, http.StatusOK, list)
}

// PATCH /api/admin/leads/{id}  { "status": "seen" | "done" }
func (s *Server) handleAdminUpdateLead(w http.ResponseWriter, r *http.Request, id int64) {
	var body struct {
		Status string `json:"status"`
	}
	if err := readJSON(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات نامعتبر است")
		return
	}
	if body.Status != "new" && body.Status != "seen" && body.Status != "done" {
		writeErr(w, http.StatusBadRequest, "وضعیت نامعتبر است")
		return
	}
	if _, err := s.DB.Exec(`UPDATE leads SET status = ? WHERE id = ?`, body.Status, id); err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در بروزرسانی")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
