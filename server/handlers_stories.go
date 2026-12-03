package main

import "net/http"

type StoryGroup struct {
	Showroom Showroom `json:"showroom"`
	Cars     []Car    `json:"cars"`
}

// GET /api/stories?province=  → برای هر نمایشگاهِ تاییدشده که حداقل یک خودرو موجود دارد، یک گروه استوری برمی‌گرداند
func (s *Server) handleStories(w http.ResponseWriter, r *http.Request) {
	province := r.URL.Query().Get("province")

	q := `SELECT ` + showroomSelectCols + ` FROM showrooms sh
		WHERE sh.approved = 1
		AND EXISTS (SELECT 1 FROM cars c WHERE c.showroom_id = sh.id AND c.status = 'available')`
	args := []any{}
	if province != "" {
		q += ` AND sh.province = ?`
		args = append(args, province)
	}
	q += ` ORDER BY (SELECT MAX(c.created_at) FROM cars c WHERE c.showroom_id = sh.id AND c.status='available') DESC`

	rows, err := s.DB.Query(q, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در خواندن استوری‌ها")
		return
	}
	shs := []Showroom{}
	for rows.Next() {
		sh, err := scanShowroomRow(rows)
		if err != nil {
			rows.Close()
			writeErr(w, http.StatusInternalServerError, "خطا در خواندن استوری‌ها")
			return
		}
		shs = append(shs, sh)
	}
	rows.Close()

	groups := make([]StoryGroup, 0, len(shs))
	for _, sh := range shs {
		carRows, err := s.DB.Query(`SELECT `+carSelectCols+`
			FROM cars c JOIN showrooms s ON s.id = c.showroom_id
			WHERE c.showroom_id = ? AND c.status = 'available'
			ORDER BY c.created_at DESC`, sh.ID)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "خطا در خواندن آگهی‌های نمایشگاه")
			return
		}
		cars := []Car{}
		for carRows.Next() {
			c, err := scanCarRow(carRows)
			if err != nil {
				carRows.Close()
				writeErr(w, http.StatusInternalServerError, "خطا در خواندن آگهی‌ها")
				return
			}
			cars = append(cars, c)
		}
		carRows.Close()
		_ = s.attachImages(cars)
		groups = append(groups, StoryGroup{Showroom: sh, Cars: cars})
	}

	writeJSON(w, http.StatusOK, groups)
}
