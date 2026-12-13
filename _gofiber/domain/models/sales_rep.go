package models

type SalesRep struct {
	BaseModel
	LineUserID   string `gorm:"uniqueIndex;not null"` // LINE user ID (U...)
	DisplayName  string `gorm:"not null"`
	PictureURL   string
	Nickname     string // ชื่อเล่นที่ admin ตั้ง
	EmployeeCode string // รหัสเซลล์ (admin กำหนด)
	Area         string // พื้นที่รับผิดชอบ
	Role         string `gorm:"not null;default:'sales'"` // sales, surveyor
	Status       string `gorm:"not null;default:'active'"` // active, inactive, pending
	IsAdmin      bool   `gorm:"not null;default:false"`    // LIFF admin mode
}
