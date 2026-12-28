package models

import "github.com/google/uuid"

// ExpressRepCode รหัสพนักงานที่เคยพบในไฟล์ของ Express แต่ละชุด และกลุ่มที่แอดมินเลือกให้
// ถ้ารหัสตรงกับเซลล์ในระบบ ใช้กลุ่มของเซลล์แทนเสมอ
type ExpressRepCode struct {
	BaseModel
	ExpressSourceID uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex:idx_express_rep_codes_code,priority:1"`
	RawCode         string     `gorm:"not null;uniqueIndex:idx_express_rep_codes_code,priority:2"`
	RawName         string     // ชื่อล่าสุดในไฟล์
	LineGroupID     *uuid.UUID `gorm:"type:uuid"`
	NoSend          bool       `gorm:"not null;default:false"` // แอดมินเลือกไม่ส่งเข้ากลุ่มไหน
}
