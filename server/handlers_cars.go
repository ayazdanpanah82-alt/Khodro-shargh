package main

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
)

// GET /api/cars?q=&province=&city=&body=&minPrice=&maxPrice=&sort=new&showroomId=&limit=&offset=
func (s *Server) handleListCars(w http.ResponseWriter, r *http.Request) {
	qs := r.URL.Query()
	where := []string{"c.status = 'available'", "s.approved = 1"}
	args := []any{}

	if v := strings.TrimSpace(qs.Get("q")); v != "" {
		where = append(where, "(c.title LIKE ? OR s.name LIKE ? OR s.city LIKE ?)")
		like := "%" + v + "%"
		args = append(args, like, like, like)
	}
	if v := qs.Get("province"); v != "" {
		where = append(where, "s.province = ?")
		args = append(args, v)
	}
	if v := qs.Get("city"); v != "" {
		where = append(where, "s.city = ?")
		args = append(args, v)
	}
	if v := qs.Get("body"); v != "" {
		where = append(where, "c.body = ?")
		args = append(args, v)
	}
	if v := qs.Get("showroomId"); v != "" {
		where = append(where, "c.showroom_id = ?")
		args = append(args, v)
	}
	if v := qs.Get("minPrice"); v != "" {
		where = append(where, "c.price >= ?")
		args = append(args, v)
	}
	if v := qs.Get("maxPrice"); v != "" {
		where = append(where, "c.price <= ?")
		args = append(args, v)
	}
	if qs.Get("offersOnly") == "1" {
		where = append(where, "c.old_price > 0 AND c.old_price > c.price")
	}

	order := "c.created_at DESC"
	switch qs.Get("sort") {
	case "cheap":
		order = "c.price ASC"
	case "exp":
		order = "c.price DESC"
	case "km":
		order = "c.km ASC"
	case "discount":
		order = "(c.old_price - c.price) DESC"
	}

	limit := clampInt(qs.Get("limit"), 24, 1, 100)
	offset := clampInt(qs.Get("offset"), 0, 0, 1_000_000)

	q := `SELECT ` + carSelectCols + `
		FROM cars c JOIN showrooms s ON s.id = c.showroom_id
		WHERE ` + strings.Join(where, " AND ") + `
		ORDER BY ` + order + `
		LIMIT ? OFFSET ?`
	args = append(args, limit, offset)

	rows, err := s.DB.Query(q, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در خواندن آگهی‌ها")
		return
	}
	defer rows.Close()

	cars := []Car{}
	for rows.Next() {
		c, err := scanCarRow(rows)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "خطا در خواندن آگهی‌ها")
			return
		}
		cars = append(cars, c)
	}
	rows.Close()
	if err := s.attachImages(cars); err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در خواندن تصاویر")
		return
	}

	var total int
	countQ := `SELECT COUNT(*) FROM cars c JOIN showrooms s ON s.id = c.showroom_id WHERE ` + strings.Join(where, " AND ")
	_ = s.DB.QueryRow(countQ, args[:len(args)-2]...).Scan(&total)

	writeJSON(w, http.StatusOK, map[string]any{"items": cars, "total": total})
}

// GET /api/cars/{id}
func (s *Server) handleGetCar(w http.ResponseWriter, r *http.Request, id int64) {
	c, err := s.getCarByID(id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeErr(w, http.StatusNotFound, "آگهی پیدا نشد")
			return
		}
		writeErr(w, http.StatusInternalServerError, "خطای داخلی")
		return
	}
	writeJSON(w, http.StatusOK, c)
}

type carPayload struct {
	Title       string `json:"title"`
	Year        int    `json:"year"`
	KM          int    `json:"km"`
	Gear        string `json:"gear"`
	Fuel        string `json:"fuel"`
	Body        string `json:"body"`
	ColorName   string `json:"colorName"`
	Price       int64  `json:"price"`
	OldPrice    int64  `json:"oldPrice"`
	Inspected   bool   `json:"inspected"`
	Description string `json:"description"`
	Status      string `json:"status"`
}

func (p *carPayload) validate() string {
	if strings.TrimSpace(p.Title) == "" {
		return "عنوان خودرو الزامی است"
	}
	if p.Year < 1300 || p.Year > 1500 {
		if p.Year < 1900 || p.Year > 2100 {
			return "سال ساخت نامعتبر است"
		}
	}
	if p.Price <= 0 {
		return "قیمت باید بزرگتر از صفر باشد"
	}
	if p.Gear == "" {
		p.Gear = "اتوماتیک"
	}
	if p.Fuel == "" {
		p.Fuel = "بنزین"
	}
	if p.Body == "" {
		p.Body = "sedan"
	}
	return ""
}

// POST /api/showrooms/me/cars  (JSON) — نمایشگاه‌دار آگهی جدید می‌سازد (بدون عکس، عکس جداگانه آپلود می‌شود)
func (s *Server) handleCreateCar(w http.ResponseWriter, r *http.Request) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "ابتدا باید نمایشگاه خود را ثبت کنید")
		return
	}

	var p carPayload
	if err := readJSON(r, &p); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	if msg := p.validate(); msg != "" {
		writeErr(w, http.StatusBadRequest, msg)
		return
	}

	res, err := s.DB.Exec(`
		INSERT INTO cars (showroom_id, title, year, km, gear, fuel, body, color_name, price, old_price, inspected, description)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		sh.ID, p.Title, p.Year, p.KM, p.Gear, p.Fuel, p.Body, p.ColorName, p.Price, p.OldPrice, boolToInt(p.Inspected), p.Description,
	)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در ثبت آگهی")
		return
	}
	id, _ := res.LastInsertId()
	c, _ := s.getCarByID(id)
	writeJSON(w, http.StatusCreated, c)
}

// PUT /api/showrooms/me/cars/{id}
func (s *Server) handleUpdateCar(w http.ResponseWriter, r *http.Request, id int64) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "نمایشگاهی برای شما ثبت نشده است")
		return
	}
	if !s.carBelongsToShowroom(id, sh.ID) {
		writeErr(w, http.StatusForbidden, "این آگهی متعلق به نمایشگاه شما نیست")
		return
	}

	var p carPayload
	if err := readJSON(r, &p); err != nil {
		writeErr(w, http.StatusBadRequest, "اطلاعات ارسالی نامعتبر است")
		return
	}
	if msg := p.validate(); msg != "" {
		writeErr(w, http.StatusBadRequest, msg)
		return
	}
	status := p.Status
	if status != "available" && status != "sold" && status != "hidden" {
		status = "available"
	}

	_, err = s.DB.Exec(`
		UPDATE cars SET title=?, year=?, km=?, gear=?, fuel=?, body=?, color_name=?, price=?, old_price=?,
			inspected=?, description=?, status=?, updated_at=datetime('now')
		WHERE id = ?`,
		p.Title, p.Year, p.KM, p.Gear, p.Fuel, p.Body, p.ColorName, p.Price, p.OldPrice,
		boolToInt(p.Inspected), p.Description, status, id,
	)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در بروزرسانی آگهی")
		return
	}
	c, _ := s.getCarByID(id)
	writeJSON(w, http.StatusOK, c)
}

// DELETE /api/showrooms/me/cars/{id}
func (s *Server) handleDeleteCar(w http.ResponseWriter, r *http.Request, id int64) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "نمایشگاهی برای شما ثبت نشده است")
		return
	}
	if !s.carBelongsToShowroom(id, sh.ID) {
		writeErr(w, http.StatusForbidden, "این آگهی متعلق به نمایشگاه شما نیست")
		return
	}
	imgs, _ := s.loadImages(id)
	if _, err := s.DB.Exec(`DELETE FROM cars WHERE id = ?`, id); err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در حذف آگهی")
		return
	}
	for _, p := range imgs {
		removeUploadedFile(s.UploadDir, p)
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// GET /api/showrooms/me/cars  (نمایشگاه‌دار همه آگهی‌های خودش را می‌بیند؛ شامل فروخته‌شده/مخفی)
func (s *Server) handleListMyCars(w http.ResponseWriter, r *http.Request) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "نمایشگاهی برای شما ثبت نشده است")
		return
	}
	rows, err := s.DB.Query(`SELECT `+carSelectCols+`
		FROM cars c JOIN showrooms s ON s.id = c.showroom_id
		WHERE c.showroom_id = ? ORDER BY c.created_at DESC`, sh.ID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در خواندن آگهی‌ها")
		return
	}
	defer rows.Close()
	cars := []Car{}
	for rows.Next() {
		c, err := scanCarRow(rows)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "خطا در خواندن آگهی‌ها")
			return
		}
		cars = append(cars, c)
	}
	rows.Close()
	_ = s.attachImages(cars)
	writeJSON(w, http.StatusOK, cars)
}

func (s *Server) carBelongsToShowroom(carID, showroomID int64) bool {
	var id int64
	err := s.DB.QueryRow(`SELECT id FROM cars WHERE id = ? AND showroom_id = ?`, carID, showroomID).Scan(&id)
	return err == nil
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}

func clampInt(s string, def, min, max int) int {
	n, err := strconv.Atoi(s)
	if err != nil {
		return def
	}
	if n < min {
		return min
	}
	if n > max {
		return max
	}
	return n
}
