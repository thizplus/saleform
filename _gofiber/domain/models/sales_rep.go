package models

import "github.com/google/uuid"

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
	LineGroupID  *uuid.UUID `gorm:"type:uuid;index"` // กลุ่มของเซลล์ (nil = ยังไม่จัดกลุ่ม) อยู่ได้กลุ่มเดียว
}
