package models

// ExpressSource โปรแกรม Express แต่ละชุด — เป็นหลักของไฟล์บิล ยอดขาย และรหัสลูกค้า
type ExpressSource struct {
	BaseModel
	Name     string `gorm:"not null"`
	IsActive bool   `gorm:"not null;default:true"`
}
