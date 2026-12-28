package models

import (
	"time"

	"github.com/google/uuid"
)

type LineGroup struct {
	BaseModel
	GroupID      string `gorm:"uniqueIndex;not null"` // LINE group ID (C...)
	GroupName    string
	IsSalesGroup bool `gorm:"not null;default:false"`
	// ExpressSourceID Express ที่กลุ่มนี้ใช้ (nil = ยังไม่ได้เลือก)
	ExpressSourceID *uuid.UUID `gorm:"type:uuid;index"`
	BotJoinedAt     *time.Time
	LeftAt          *time.Time // บอทไม่อยู่ในกลุ่มแล้ว (nil = ยังอยู่)
	MemberCount     int        `gorm:"default:0"`
}
