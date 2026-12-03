package main

import (
	"log"
)

// seedIfEmpty یک حساب ادمین پیش‌فرض می‌سازد تا بلافاصله بعد از نصب بتوان وارد پنل مدیریت شد.
// شماره/رمز را می‌توان با متغیرهای محیطی ADMIN_PHONE و ADMIN_PASSWORD تغییر داد.
func (s *Server) seedIfEmpty() error {
	var count int
	if err := s.DB.QueryRow(`SELECT COUNT(*) FROM users WHERE role = 'admin'`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	phone := envOr("ADMIN_PHONE", "09120000000")
	password := envOr("ADMIN_PASSWORD", "admin123456")
	hash, err := hashPassword(password)
	if err != nil {
		return err
	}
	_, err = s.DB.Exec(
		`INSERT INTO users (phone, name, password, role) VALUES (?, ?, ?, 'admin')`,
		phone, "مدیر سایت", hash,
	)
	if err != nil {
		return err
	}
	log.Printf("حساب مدیر پیش‌فرض ساخته شد → شماره: %s  رمز: %s  (حتماً بعداً تغییر بده)", phone, password)
	return nil
}
