package models

import (
	"time"

	"github.com/google/uuid"
)

// CustomerPhone เบอร์โทรแต่ละเบอร์ของลูกค้า
type CustomerPhone struct {
	Phone     string `json:"phone"`
	Name      string `json:"name"`
	IsPrimary bool   `json:"isPrimary"`
}

// Customer — ลูกค้า (สร้างอัตโนมัติจากบิล หรือ import จาก XLSX)
type Customer struct {
	BaseModel
	Code        string     `gorm:"uniqueIndex:idx_customers_express_code,priority:2;not null"` // รหัสลูกค้า เช่น ก001, ซ050 (ห้ามซ้ำใน Express เดียวกัน)
	Name        string     // ชื่อ-สกุล (ว่าง = ยังไม่มีข้อมูล)
	Phones      string     `gorm:"type:jsonb;default:'[]'"` // JSON array of CustomerPhone
	RepCode     string     `gorm:"index"` // รหัสพนักงานขาย เช่น 101, 211
	Note        string     // หมายเหตุ
	ExpressSourceID *uuid.UUID `gorm:"type:uuid;index;uniqueIndex:idx_customers_express_code,priority:1"` // มาจาก Express ชุดไหน
	FirstSeenAt *time.Time // วันที่เปิดบิลครั้งแรก (จากบิลประจำวัน)
}
