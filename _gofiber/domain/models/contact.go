package models

import (
	"time"

	"github.com/google/uuid"
)

// Contact stores contacts linked to sites (ผู้ติดต่อหลายคนต่อใบงาน)
type Contact struct {
	BaseModel
	SiteID      uuid.UUID `gorm:"type:uuid;index;not null"`
	Name        string    // ชื่อผู้ติดต่อ
	Phone       string    `gorm:"index"` // normalized: 0812345678
	ContactType string    // ผู้มุ่งหวังใหม่, ลูกค้าเก่า, ไม่พบผู้มีอำนาจตัดสินใจ
	Authority   string    // มีอำนาจตัดสินใจ, ไม่มีอำนาจ, ไม่แน่ใจ
	Role        string    // เจ้าของ, ช่าง, ไม่แน่ใจ
	IsPrimary   bool      `gorm:"not null;default:false"`

	// AdminHiddenAt แอดมินซ่อนจากหน้า "ผู้ติดต่อ" — ใบงานยังเห็นตามปกติ (nil = ไม่ซ่อน)
	AdminHiddenAt *time.Time
}
