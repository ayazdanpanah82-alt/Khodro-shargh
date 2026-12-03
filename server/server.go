package main

import "database/sql"

type Server struct {
	DB        *sql.DB
	UploadDir string
	StaticDir string
}
