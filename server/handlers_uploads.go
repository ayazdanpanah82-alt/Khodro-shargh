package main

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"
)

const maxUploadSize = 8 << 20 // ۸ مگابایت برای هر عکس

var allowedImageExt = map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".webp": true}

// POST /api/showrooms/me/cars/{id}/images  (multipart/form-data, field: "images", چندتایی مجاز)
func (s *Server) handleUploadCarImages(w http.ResponseWriter, r *http.Request, carID int64) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "نمایشگاهی برای شما ثبت نشده است")
		return
	}
	if !s.carBelongsToShowroom(carID, sh.ID) {
		writeErr(w, http.StatusForbidden, "این آگهی متعلق به نمایشگاه شما نیست")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxUploadSize*10)
	if err := r.ParseMultipartForm(maxUploadSize * 10); err != nil {
		writeErr(w, http.StatusBadRequest, "حجم فایل‌ها بیش از حد مجاز است")
		return
	}
	files := r.MultipartForm.File["images"]
	if len(files) == 0 {
		writeErr(w, http.StatusBadRequest, "هیچ فایلی ارسال نشده است")
		return
	}

	carDir := filepath.Join(s.UploadDir, "cars", fmt.Sprint(carID))
	if err := os.MkdirAll(carDir, 0o755); err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در ایجاد پوشه آپلود")
		return
	}

	var saved []string
	for _, fh := range files {
		ext := strings.ToLower(filepath.Ext(fh.Filename))
		if !allowedImageExt[ext] {
			continue
		}
		if fh.Size > maxUploadSize {
			continue
		}
		src, err := fh.Open()
		if err != nil {
			continue
		}
		name := uuid.NewString() + ext
		dstPath := filepath.Join(carDir, name)
		dst, err := os.Create(dstPath)
		if err != nil {
			src.Close()
			continue
		}
		_, err = io.CopyN(dst, src, maxUploadSize+1)
		src.Close()
		dst.Close()
		if err != nil && err != io.EOF {
			os.Remove(dstPath)
			continue
		}
		rel := "/uploads/cars/" + fmt.Sprint(carID) + "/" + name
		saved = append(saved, rel)
	}

	if len(saved) == 0 {
		writeErr(w, http.StatusBadRequest, "هیچ فایل معتبری (jpg/png/webp) ذخیره نشد")
		return
	}

	for i, rel := range saved {
		_, _ = s.DB.Exec(`INSERT INTO car_images (car_id, path, sort_order) VALUES (?, ?, ?)`, carID, rel, i)
	}

	imgs, _ := s.loadImages(carID)
	writeJSON(w, http.StatusOK, map[string]any{"images": imgs})
}

// DELETE /api/showrooms/me/cars/{id}/images?path=/uploads/cars/..
func (s *Server) handleDeleteCarImage(w http.ResponseWriter, r *http.Request, carID int64) {
	u := userFromCtx(r.Context())
	sh, err := s.myShowroom(u.ID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "نمایشگاهی برای شما ثبت نشده است")
		return
	}
	if !s.carBelongsToShowroom(carID, sh.ID) {
		writeErr(w, http.StatusForbidden, "این آگهی متعلق به نمایشگاه شما نیست")
		return
	}
	path := r.URL.Query().Get("path")
	if path == "" {
		writeErr(w, http.StatusBadRequest, "مسیر تصویر مشخص نشده است")
		return
	}
	if _, err := s.DB.Exec(`DELETE FROM car_images WHERE car_id = ? AND path = ?`, carID, path); err != nil {
		writeErr(w, http.StatusInternalServerError, "خطا در حذف تصویر")
		return
	}
	removeUploadedFile(s.UploadDir, path)
	imgs, _ := s.loadImages(carID)
	writeJSON(w, http.StatusOK, map[string]any{"images": imgs})
}

func removeUploadedFile(uploadDir, relPath string) {
	if !strings.HasPrefix(relPath, "/uploads/") {
		return
	}
	full := filepath.Join(uploadDir, strings.TrimPrefix(relPath, "/uploads/"))
	_ = os.Remove(full)
}
