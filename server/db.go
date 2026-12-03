package main

import (
	"database/sql"

	_ "modernc.org/sqlite"
)

// باز کردن دیتابیس و ساخت جدول‌ها در صورت نبودن
func openDB(path string) (*sql.DB, error) {
	db, err := sql.Open("sqlite", path+"?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // modernc.org/sqlite + WAL: نوشتن تک‌رشته‌ای برای جلوگیری از قفل‌شدگی

	if _, err := db.Exec(schema); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

const schema = `
CREATE TABLE IF NOT EXISTS users (
	id         INTEGER PRIMARY KEY AUTOINCREMENT,
	phone      TEXT NOT NULL UNIQUE,
	name       TEXT NOT NULL DEFAULT '',
	password   TEXT NOT NULL,
	role       TEXT NOT NULL DEFAULT 'user',    -- user | showroom | admin
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS showrooms (
	id         INTEGER PRIMARY KEY AUTOINCREMENT,
	owner_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
	name       TEXT NOT NULL,
	province   TEXT NOT NULL,   -- razavi | south | north
	city       TEXT NOT NULL,
	area       TEXT NOT NULL DEFAULT '',
	phone      TEXT NOT NULL DEFAULT '',
	hue        INTEGER NOT NULL DEFAULT 200,
	logo       TEXT NOT NULL DEFAULT '',
	approved   INTEGER NOT NULL DEFAULT 0,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cars (
	id          INTEGER PRIMARY KEY AUTOINCREMENT,
	showroom_id INTEGER NOT NULL REFERENCES showrooms(id) ON DELETE CASCADE,
	title       TEXT NOT NULL,
	year        INTEGER NOT NULL,
	km          INTEGER NOT NULL DEFAULT 0,
	gear        TEXT NOT NULL DEFAULT 'اتوماتیک',
	fuel        TEXT NOT NULL DEFAULT 'بنزین',
	body        TEXT NOT NULL DEFAULT 'sedan',
	color_name  TEXT NOT NULL DEFAULT '',
	price       INTEGER NOT NULL DEFAULT 0,
	old_price   INTEGER NOT NULL DEFAULT 0,
	inspected   INTEGER NOT NULL DEFAULT 0,
	status      TEXT NOT NULL DEFAULT 'available', -- available | sold | hidden
	description TEXT NOT NULL DEFAULT '',
	created_at  TEXT NOT NULL DEFAULT (datetime('now')),
	updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS car_images (
	id         INTEGER PRIMARY KEY AUTOINCREMENT,
	car_id     INTEGER NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
	path       TEXT NOT NULL,
	sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS leads (
	id          INTEGER PRIMARY KEY AUTOINCREMENT,
	kind        TEXT NOT NULL,  -- sell | request | partner | inquiry
	name        TEXT NOT NULL DEFAULT '',
	phone       TEXT NOT NULL DEFAULT '',
	payload     TEXT NOT NULL DEFAULT '{}',
	car_id      INTEGER REFERENCES cars(id) ON DELETE SET NULL,
	status      TEXT NOT NULL DEFAULT 'new', -- new | seen | done
	created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
	token      TEXT PRIMARY KEY,
	user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cars_showroom ON cars(showroom_id);
CREATE INDEX IF NOT EXISTS idx_cars_status ON cars(status);
CREATE INDEX IF NOT EXISTS idx_showrooms_province ON showrooms(province);
`
