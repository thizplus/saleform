package models

// Customer — ลูกค้าจากระบบบัญชี Express (import จาก XLSX)
type Customer struct {
	BaseModel
	Code    string `gorm:"uniqueIndex;not null"` // รหัสลูกค้า เช่น ก001, ซ050
	Name    string `gorm:"not null"`             // ชื่อ-สกุล
	Phone   string `gorm:"index"`                // เบอร์โทรหลัก (normalized)
	Phone2  string // เบอร์โทรสำรอง
	RepCode string `gorm:"index"` // รหัสพนักงานขาย เช่น 101, 211
	Note    string // หมายเหตุ
}
