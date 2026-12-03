package main

import (
	"database/sql"
)

func scanCarRow(rows *sql.Rows) (Car, error) {
	var c Car
	var oldPrice sql.NullInt64
	err := rows.Scan(
		&c.ID, &c.ShowroomID, &c.Title, &c.Year, &c.KM, &c.Gear, &c.Fuel, &c.Body,
		&c.ColorName, &c.Price, &oldPrice, &c.Inspected, &c.Status, &c.Description,
		&c.CreatedAt, &c.UpdatedAt,
		&c.ShowroomName, &c.ShowroomCity, &c.ShowroomProvince, &c.ShowroomHue, &c.ShowroomPhone,
	)
	c.OldPrice = oldPrice.Int64
	return c, err
}

const carSelectCols = `
	c.id, c.showroom_id, c.title, c.year, c.km, c.gear, c.fuel, c.body,
	c.color_name, c.price, c.old_price, c.inspected, c.status, c.description,
	c.created_at, c.updated_at,
	s.name, s.city, s.province, s.hue, s.phone
`

func (s *Server) loadImages(carID int64) ([]string, error) {
	rows, err := s.DB.Query(`SELECT path FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, id ASC`, carID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var imgs []string
	for rows.Next() {
		var p string
		if err := rows.Scan(&p); err != nil {
			return nil, err
		}
		imgs = append(imgs, p)
	}
	return imgs, rows.Err()
}

func (s *Server) attachImages(cars []Car) error {
	for i := range cars {
		imgs, err := s.loadImages(cars[i].ID)
		if err != nil {
			return err
		}
		cars[i].Images = imgs
	}
	return nil
}

func (s *Server) getCarByID(id int64) (*Car, error) {
	row := s.DB.QueryRow(`
		SELECT `+carSelectCols+`
		FROM cars c JOIN showrooms s ON s.id = c.showroom_id
		WHERE c.id = ?`, id)
	var c Car
	var oldPrice sql.NullInt64
	err := row.Scan(
		&c.ID, &c.ShowroomID, &c.Title, &c.Year, &c.KM, &c.Gear, &c.Fuel, &c.Body,
		&c.ColorName, &c.Price, &oldPrice, &c.Inspected, &c.Status, &c.Description,
		&c.CreatedAt, &c.UpdatedAt,
		&c.ShowroomName, &c.ShowroomCity, &c.ShowroomProvince, &c.ShowroomHue, &c.ShowroomPhone,
	)
	if err != nil {
		return nil, err
	}
	c.OldPrice = oldPrice.Int64
	imgs, err := s.loadImages(c.ID)
	if err != nil {
		return nil, err
	}
	c.Images = imgs
	return &c, nil
}

func scanShowroomRow(row interface {
	Scan(dest ...any) error
}) (Showroom, error) {
	var sh Showroom
	var ownerID sql.NullInt64
	err := row.Scan(&sh.ID, &ownerID, &sh.Name, &sh.Province, &sh.City, &sh.Area, &sh.Phone, &sh.Hue, &sh.Logo, &sh.Approved, &sh.CreatedAt, &sh.CarCount)
	sh.OwnerID = ownerID.Int64
	return sh, err
}

const showroomSelectCols = `
	sh.id, sh.owner_id, sh.name, sh.province, sh.city, sh.area, sh.phone, sh.hue, sh.logo, sh.approved, sh.created_at,
	(SELECT COUNT(*) FROM cars c WHERE c.showroom_id = sh.id AND c.status = 'available')
`
