package models

type AdminUser struct {
	BaseModel
	Email        string `gorm:"uniqueIndex;not null"`
	PasswordHash string `gorm:"not null"`
	DisplayName  string `gorm:"not null"`
	Role         string `gorm:"not null;default:'admin'"` // admin, office, viewer
	IsActive     bool   `gorm:"not null;default:true"`
	LineUserID   string `gorm:"uniqueIndex"` // ผูก LINE account (optional)
	LineName     string // ชื่อ LINE (เก็บตอนผูก)
	LinePicture  string // รูป LINE (เก็บตอนผูก)
}
