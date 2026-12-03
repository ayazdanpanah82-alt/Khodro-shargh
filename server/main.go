package main

import (
	"log"
	"net/http"
	"os"
)

func main() {
	dataDir := envOr("DATA_DIR", "../data")
	uploadDir := envOr("UPLOAD_DIR", "../uploads")
	staticDir := envOr("STATIC_DIR", "..")
	addr := envOr("ADDR", ":8080")

	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		log.Fatal(err)
	}
	if err := os.MkdirAll(uploadDir, 0o755); err != nil {
		log.Fatal(err)
	}

	db, err := openDB(dataDir + "/app.db")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	srv := &Server{DB: db, UploadDir: uploadDir, StaticDir: staticDir}
	if err := srv.seedIfEmpty(); err != nil {
		log.Fatal(err)
	}

	mux := srv.Routes()

	log.Printf("خودرو شرق — سرور روی %s بالا آمد", addr)
	log.Fatal(http.ListenAndServe(addr, withCORS(mux)))
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
