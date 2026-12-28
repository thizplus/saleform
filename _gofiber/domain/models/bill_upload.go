package models

import (
	"time"

	"github.com/google/uuid"
)

// BillUpload — ไฟล์ยอดบิลรายวันจาก Express
type BillUpload struct {
	BaseModel
	BillDate    time.Time `gorm:"type:date;index;not null"` // วันที่ของข้อมูลบิล
	ExpressSourceID *uuid.UUID `gorm:"type:uuid;index"` // มาจาก Express ชุดไหน
	DateFrom    time.Time `gorm:"type:date"`                // ช่วงเริ่ม (จาก header)
	DateTo      time.Time `gorm:"type:date"`                // ช่วงสิ้นสุด
	FileName    string
	TotalSales  int64   // ยอดขายรวม (satang)
	TotalCost   int64   // ต้นทุนรวม
	TotalProfit int64   // กำไรรวม
	ProfitPct   float64 // %กำไร
	SentAt      *time.Time // ส่งครบทุกกลุ่มแล้ว (รายกลุ่มอยู่ที่ BillGroupSend)
	UploadedByID *uuid.UUID `gorm:"type:uuid"`

	Items []BillItem `gorm:"foreignKey:BillUploadID"`
}

// BillItem — รายการยอดขายแต่ละพนักงาน
type BillItem struct {
	BaseModel
	BillUploadID uuid.UUID  `gorm:"type:uuid;index;not null"`
	RawName      string     // ชื่อจากไฟล์ เช่น "กฤติมา (ฝน)"
	RawCode      string     // รหัสจากไฟล์ เช่น "211"
	MatchedRepID *uuid.UUID `gorm:"type:uuid"` // FK → sales_reps (nullable)
	LineGroupID  *uuid.UUID `gorm:"type:uuid;index"` // กลุ่ม ณ วันที่อัปโหลด (nil = ไม่ส่งเข้ากลุ่ม หรือยังไม่ได้เลือก)
	Deposit       int64      // เงินมัดจำ (satang)
	SalesAmount   int64      // ยอดขาย (satang)
	Cost          int64      // ต้นทุน (satang)
	Profit        int64      // กำไร (satang)
	ProfitPct     float64    // %กำไร
	BillCount        int        // จำนวนบิล (IV/I7 lines)
	CreditNoteCount  int        // จำนวนลดหนี้ (SR/S7 lines)
	CreditNoteAmount int64      // ยอดลดหนี้รวม (satang)
	CustomerCodes    string     // รหัสลูกค้า comma-separated
}
