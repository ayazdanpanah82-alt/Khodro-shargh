package main

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
)

var validProvinces = map[string]bool{"razavi": true, "south": true, "north": true}

// GET /api/showrooms?province=razavi  → فهرست عمومی نمایشگاه‌های تاییدشده با تعداد خودرو
func (s *Server) handleListShowrooms(w http.ResponseWriter, r *http.Request) {
	province := r.URL.Query().Get("province")
	q := `SELECT ` + showroomSelectCols + ` FROM showrooms sh WHERE sh.approved = 1`
	args := []any{}
	if province != "" {
		q += ` AND sh.province = ?`
		args = append(args, province)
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

// GET /api/showrooms/{id}
func (s *Server) handleGetShowroom(w http.ResponseWriter, r *http.Request, id int64) {
	row := s.DB.QueryRow(`SELECT `+showroomSelectCols+` FROM showrooms sh WHERE sh.id = ?`, id)
	sh, err := scanShowroomRow(row)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeErr(w, http.StatusNotFound, "نمایشگاه پیدا نشد")
			return
		}
		writeErr(w, http.StatusInternalServerError, "خطای داخلی")
		return
	}
	writeJSON(w, http.StatusOK, sh)
}

type createShowroomReq struct {
	Name     string `json:"name"`
	Province string `json:"province"`
	City     string `json:"city"`
	Area     string `json:"area"`
	Phone    string `json:"phone"`
}

// POST /api/showrooms  (نیازمند ورود؛ کاربر به‌صورت خودکار نقشش showroom می‌شود)
// نمایشگاه تا تایید ادمین در سایت عمومی دیده نمی‌شود.
func (s *Server) handleCreateShowroom(w http.ResponseWriter, r *http.Request) {
	u := userFromCtx(r.Context())

	var existing int64
	err := s.DB.QueryRow(`SELECT id FROM showrooms WHERE owner_id = ?`, u.ID).Scan(&existing)
	if err == nil {
		writeErr(w, http.StatusConflict, "شما قبلاً یک نمایشگاه ثبت کرده‌اید")
		return
	}

	var req createShowroomReq
	if err := readJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.City = strings.TrimSpace(req.City)
	if req.Name == "" || req.City == "" || !validProvinces[req.Province] {
		writeErr(w, http.StatusBadRequest, "نام، شهر و استان الزامی است")
		return
	}
	phone := req.Phone
	if phone == "" {
		phone = u.Phone
	}
	hue := int(sumBytes(req.Name) % 360)

	res, err := s.DB.Exec(
		`INSERT INTO showrooms (owner_id, name, province, city, area, phone, hue, approved) VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
		u.ID, req.Name, req.Province, req.City, req.Area, phone, hue,
	)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در ثبت نمایشگاه")
		return
	}

	// کاربر از این پس نقش showroom دارد
	_, _ = s.DB.Exec(`UPDATE users SET role = 'showroom' WHERE id = ?`, u.ID)

	id, _ := res.LastInsertId()
	row := s.DB.QueryRow(`SELECT `+showroomSelectCols+` FROM showrooms sh WHERE sh.id = ?`, id)
	sh, _ := scanShowroomRow(row)
	writeJSON(w, http.StatusCreated, map[string]any{
		"showroom": sh,
		"message":  "درخواست شما ثبت شد و پس از تایید مدیر سایت نمایش داده می‌شود",
	})
}

// PATCH /api/showrooms/me  (نمایشگاه‌دار پروفایل خودش را ویرایش می‌کند)
func (s *Server) handleUpdateMyShowroom(w http.ResponseWriter, r *http.Request) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "نمایشگاهی برای شما ثبت نشده است")
		return
	}
	var req createShowroomReq
	if err := readJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	if strings.TrimSpace(req.Name) != "" {
		sh.Name = strings.TrimSpace(req.Name)
	}
	if validProvinces[req.Province] {
		sh.Province = req.Province
	}
	if strings.TrimSpace(req.City) != "" {
		sh.City = strings.TrimSpace(req.City)
	}
	sh.Area = req.Area
	if req.Phone != "" {
		sh.Phone = req.Phone
	}
	_, err = s.DB.Exec(
		`UPDATE showrooms SET name=?, province=?, city=?, area=?, phone=? WHERE id=?`,
		sh.Name, sh.Province, sh.City, sh.Area, sh.Phone, sh.ID,
	)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در بروزرسانی")
		return
	}
	writeJSON(w, http.StatusOK, sh)
}

func (s *Server) myShowroom(ownerID int64) (*Showroom, error) {
	row := s.DB.QueryRow(`SELECT `+showroomSelectCols+` FROM showrooms sh WHERE sh.owner_id = ?`, ownerID)
	sh, err := scanShowroomRow(row)
	if err != nil {
		return nil, err
	}
	return &sh, nil
}

func sumBytes(s string) int {
	n := 0
	for _, b := range []byte(s) {
		n += int(b)
	}
	return n
}

func parseIDParam(s string) (int64, bool) {
	id, err := strconv.ParseInt(s, 10, 64)
	return id, err == nil
}
