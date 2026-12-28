package models

import (
	"time"

	"github.com/google/uuid"
)

// BillGroupSend สรุปบิลไฟล์หนึ่งส่งเข้ากลุ่มหนึ่งสำเร็จแล้ว
type BillGroupSend struct {
	BaseModel
	BillUploadID uuid.UUID `gorm:"type:uuid;not null;uniqueIndex:idx_bill_group_sends_target,priority:1"`
	LineGroupID  uuid.UUID `gorm:"type:uuid;not null;uniqueIndex:idx_bill_group_sends_target,priority:2"`
	SentAt       time.Time `gorm:"not null"`
}
