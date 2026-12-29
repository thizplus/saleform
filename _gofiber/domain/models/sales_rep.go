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
	// LineGroupStatus ปัญหาที่พบตอนเทียบกับ LINE (ว่าง = ปกติ)
	LineGroupStatus string `gorm:"not null;default:''"`
}

const (
	LineGroupStatusMultiple = "multiple" // อยู่ใน LINE มากกว่า 1 กลุ่ม ไม่รู้ว่ากลุ่มไหนคือกลุ่มจริง
	LineGroupStatusNone     = "none"     // ไม่อยู่ในกลุ่ม LINE ที่ตั้งค่าไว้เลย
)

// IsAdminUser แอดมินที่ใช้ LIFF ไม่ใช่เซลล์ จึงไม่ต้องอยู่กลุ่มไหน
func (r *SalesRep) IsAdminUser() bool {
	return r.IsAdmin || r.Role == "admin"
}
