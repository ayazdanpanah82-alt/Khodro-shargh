package main

// ---------- کاربر ----------
type User struct {
	ID    int64  `json:"id"`
	Phone string `json:"phone"`
	Name  string `json:"name"`
	Role  string `json:"role"` // user | showroom | admin
}

// ---------- نمایشگاه ----------
type Showroom struct {
	ID        int64  `json:"id"`
	OwnerID   int64  `json:"ownerId"`
	Name      string `json:"name"`
	Province  string `json:"province"`
	City      string `json:"city"`
	Area      string `json:"area"`
	Phone     string `json:"phone"`
	Hue       int    `json:"hue"`
	Logo      string `json:"logo"`
	Approved  bool   `json:"approved"`
	CarCount  int    `json:"carCount"`
	CreatedAt string `json:"createdAt"`
}

// ---------- خودرو ----------
type Car struct {
	ID          int64    `json:"id"`
	ShowroomID  int64    `json:"showroomId"`
	Title       string   `json:"title"`
	Year        int      `json:"year"`
	KM          int      `json:"km"`
	Gear        string   `json:"gear"`
	Fuel        string   `json:"fuel"`
	Body        string   `json:"body"`
	ColorName   string   `json:"colorName"`
	Price       int64    `json:"price"`
	OldPrice    int64    `json:"oldPrice"`
	Inspected   bool     `json:"inspected"`
	Status      string   `json:"status"`
	Description string   `json:"description"`
	Images      []string `json:"images"`
	CreatedAt   string   `json:"createdAt"`
	UpdatedAt   string   `json:"updatedAt"`

	// برای نمایش در فهرست عمومی
	ShowroomName     string `json:"showroomName,omitempty"`
	ShowroomCity     string `json:"showroomCity,omitempty"`
	ShowroomProvince string `json:"showroomProvince,omitempty"`
	ShowroomHue      int    `json:"showroomHue,omitempty"`
	ShowroomPhone    string `json:"showroomPhone,omitempty"`
}

// ---------- درخواست‌ها (فرم‌های سایت) ----------
type Lead struct {
	ID        int64  `json:"id"`
	Kind      string `json:"kind"` // sell | request | partner | inquiry
	Name      string `json:"name"`
	Phone     string `json:"phone"`
	Payload   string `json:"payload"` // JSON خام فرم
	CarID     *int64 `json:"carId,omitempty"`
	Status    string `json:"status"`
	CreatedAt string `json:"createdAt"`
}
