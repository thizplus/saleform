package models

import (
	"time"

	"github.com/google/uuid"
)

// DailyCheckIn เก็บข้อมูลเช็คอินก่อนเริ่มงานทุกเช้า
type DailyCheckIn struct {
	BaseModel
	RepID        uuid.UUID `gorm:"type:uuid;index;not null"`
	LineGroupID *uuid.UUID `gorm:"type:uuid;index"` // กลุ่ม ณ วันที่บันทึก — เซลล์ย้ายกลุ่มแล้วไม่เปลี่ยน
	CheckInDate  time.Time `gorm:"type:date;index;not null"` // วันที่เช็คอิน (ไม่รวมเวลา)
	LicensePlate string    `gorm:"not null"`
	Mileage      int       `gorm:"not null"` // เลขไมล์เช้า (0 = ไม่ได้ใช้รถ)
	Route        string    // เส้นทางวิ่ง (โซน/พื้นที่)
	SelfieURL    string    // URL รูปเซลฟี่
	SelfieKey    string    // storage key
	DailyKM      *int      // ระยะทางวันนี้ (ไมล์เย็น - ไมล์เช้า, nil = ยังไม่สรุปเย็น/ไม่ใช้รถ)

	// สรุปงานประจำวัน (เช็คอินเย็น)
	EveningMileage      *int       // เลขไมล์ตอนเย็น
	CallCount           *int       // โทรติดตามลูกค้ากี่ราย
	BillCount           *int       // เปิดบิลกี่บิล
	OldCustomerAmount   *int       // ยอดบิล ลค.เก่า (บาท)
	NewCustomerAmount   *int       // ยอดบิล ลค.ใหม่ (บาท)
	EveningSummaryAt    *time.Time // เวลาที่กดสรุปงาน
}

// NoVehiclePlate ตัวเลือกในช่องทะเบียนรถสำหรับวันที่ไม่ได้ใช้รถ (ต้องตรงกับ vehiclePlates ใน app_configs)
const NoVehiclePlate = "ไม่ได้ใช้รถ"

// UsesVehicle วันนั้นใช้รถหรือไม่ — ถ้าไม่ใช้รถ ไม่ต้องมีเลขไมล์
func (c *DailyCheckIn) UsesVehicle() bool {
	return c.LicensePlate != NoVehiclePlate
}

// LastMileage เลขไมล์ล่าสุดของวันนั้น: ใช้ไมล์เย็นก่อน
// ถ้าไม่ได้สรุปเย็น หรือไมล์เย็นน้อยกว่าไมล์เช้า (กรอกผิด) ใช้ไมล์เช้าแทน
func (c *DailyCheckIn) LastMileage() (mileage int, isEvening bool) {
	if c.EveningMileage != nil && *c.EveningMileage >= c.Mileage {
		return *c.EveningMileage, true
	}
	return c.Mileage, false
}
