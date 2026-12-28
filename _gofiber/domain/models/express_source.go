package models

// ExpressSource โปรแกรม Express แต่ละชุด — เป็นหลักของไฟล์บิล ยอดขาย และรหัสลูกค้า
type ExpressSource struct {
	BaseModel
	Name     string `gorm:"not null"`
	IsActive bool   `gorm:"not null;default:true"`
	// รหัสพนักงานที่ขึ้นต้นด้วยเลขนี้คือหน้าร้าน / กรณีพิเศษ (ว่าง = ไม่มี)
	StorePrefix   string `gorm:"not null;default:'1'"`
	SpecialPrefix string `gorm:"not null;default:'3'"`
}
