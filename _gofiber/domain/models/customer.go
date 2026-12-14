package models

// CustomerPhone เบอร์โทรแต่ละเบอร์ของลูกค้า
type CustomerPhone struct {
	Phone     string `json:"phone"`
	Name      string `json:"name"`
	IsPrimary bool   `json:"isPrimary"`
}

// Customer — ลูกค้าจากระบบบัญชี Express (import จาก XLSX)
type Customer struct {
	BaseModel
	Code    string `gorm:"uniqueIndex;not null"` // รหัสลูกค้า เช่น ก001, ซ050
	Name    string `gorm:"not null"`             // ชื่อ-สกุล
	Phones  string `gorm:"type:jsonb;default:'[]'"` // JSON array of CustomerPhone
	RepCode string `gorm:"index"` // รหัสพนักงานขาย เช่น 101, 211
	Note    string // หมายเหตุ
}
