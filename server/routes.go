package main

import (
	"net/http"
)

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()

	// ---------- احراز هویت ----------
	mux.HandleFunc("POST /api/auth/register", s.handleRegister)
	mux.HandleFunc("POST /api/auth/login", s.handleLogin)
	mux.HandleFunc("POST /api/auth/logout", s.handleLogout)
	mux.HandleFunc("GET /api/auth/me", s.requireAuth()(s.handleMe))

	// ---------- عمومی: خودروها و استوری‌ها ----------
	mux.HandleFunc("GET /api/cars", s.handleListCars)
	mux.HandleFunc("GET /api/cars/{id}", s.withIDParam(s.handleGetCar))
	mux.HandleFunc("GET /api/stories", s.handleStories)
	mux.HandleFunc("GET /api/showrooms", s.handleListShowrooms)
	mux.HandleFunc("GET /api/showrooms/{id}", s.withIDParam(s.handleGetShowroom))

	// ---------- فرم‌های عمومی سایت ----------
	mux.HandleFunc("POST /api/leads", s.handleCreateLead)

	// ---------- پنل نمایشگاه‌دار (نیازمند ورود؛ نقش showroom یا user تازه‌ثبت‌شده) ----------
	mux.HandleFunc("POST /api/showrooms", s.requireAuth()(s.handleCreateShowroom))
	mux.HandleFunc("PATCH /api/showrooms/me", s.requireAuth("showroom")(s.handleUpdateMyShowroom))
	mux.HandleFunc("GET /api/showrooms/me/cars", s.requireAuth("showroom")(s.handleListMyCars))
	mux.HandleFunc("POST /api/showrooms/me/cars", s.requireAuth("showroom")(s.handleCreateCar))
	mux.HandleFunc("PUT /api/showrooms/me/cars/{id}", s.requireAuth("showroom")(s.withIDParamAuth(s.handleUpdateCar)))
	mux.HandleFunc("DELETE /api/showrooms/me/cars/{id}", s.requireAuth("showroom")(s.withIDParamAuth(s.handleDeleteCar)))
	mux.HandleFunc("POST /api/showrooms/me/cars/{id}/images", s.requireAuth("showroom")(s.withIDParamAuth(s.handleUploadCarImages)))
	mux.HandleFunc("DELETE /api/showrooms/me/cars/{id}/images", s.requireAuth("showroom")(s.withIDParamAuth(s.handleDeleteCarImage)))

	// ---------- پنل ادمین ----------
	mux.HandleFunc("GET /api/admin/overview", s.requireAuth("admin")(s.handleAdminOverview))
	mux.HandleFunc("GET /api/admin/showrooms", s.requireAuth("admin")(s.handleAdminListShowrooms))
	mux.HandleFunc("PATCH /api/admin/showrooms/{id}", s.requireAuth("admin")(s.withIDParamAuth(s.handleAdminSetShowroomApproval)))
	mux.HandleFunc("GET /api/admin/leads", s.requireAuth("admin")(s.handleAdminListLeads))
	mux.HandleFunc("PATCH /api/admin/leads/{id}", s.requireAuth("admin")(s.withIDParamAuth(s.handleAdminUpdateLead)))

	// ---------- فایل‌های آپلودشده ----------
	mux.Handle("/uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir(s.UploadDir))))

	// ---------- فایل‌های استاتیک سایت (HTML/CSS/JS همان فرانت موجود) ----------
	mux.Handle("/", http.FileServer(http.Dir(s.StaticDir)))

	return mux
}

// withIDParam پارامتر عددی {id} مسیر را استخراج و به هندلر عمومی پاس می‌دهد
func (s *Server) withIDParam(next func(http.ResponseWriter, *http.Request, int64)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := parseIDParam(r.PathValue("id"))
		if !ok {
			writeErr(w, http.StatusBadRequest, "شناسه نامعتبر است")
			return
		}
		next(w, r, id)
	}
}

// withIDParamAuth مشابه بالا، برای هندلرهایی که نیاز به context کاربر دارند (middleware قبلش اجرا شده)
func (s *Server) withIDParamAuth(next func(http.ResponseWriter, *http.Request, int64)) http.HandlerFunc {
	return s.withIDParam(next)
}
