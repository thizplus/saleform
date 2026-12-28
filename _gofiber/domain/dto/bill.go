package dto

import "time"

type BillItemResponse struct {
	ID           string  `json:"id"`
	RawName      string  `json:"rawName"`
	RawCode      string  `json:"rawCode"`
	MatchedRepID *string `json:"matchedRepId"`
	RepNickname  string  `json:"repNickname"`
	LineGroupID  *string `json:"lineGroupId"` // null = ไม่ได้อยู่กลุ่มไหน
	NoSend       bool    `json:"noSend"`      // แอดมินเลือกไม่ส่งเข้ากลุ่ม
	Deposit      float64 `json:"deposit"`      // บาท
	SalesAmount  float64 `json:"salesAmount"`   // บาท
	Cost         float64 `json:"cost"`          // บาท
	Profit       float64 `json:"profit"`        // บาท
	ProfitPct    float64 `json:"profitPct"`
	BillCount        int     `json:"billCount"`
	CreditNoteCount  int     `json:"creditNoteCount"`
	CreditNoteAmount float64 `json:"creditNoteAmount"` // บาท
}

type BillUploadResponse struct {
	ID          string             `json:"id"`
	ExpressSourceID string `json:"expressSourceId"`
	BillDate    string             `json:"billDate"`
	DateFrom    string             `json:"dateFrom"`
	DateTo      string             `json:"dateTo"`
	FileName    string             `json:"fileName"`
	TotalSales  float64            `json:"totalSales"`  // บาท
	TotalCost   float64            `json:"totalCost"`   // บาท
	TotalProfit float64            `json:"totalProfit"` // บาท
	ProfitPct   float64            `json:"profitPct"`
	ItemCount   int                `json:"itemCount"`
	Items       []BillItemResponse `json:"items"`
}

type BillUploadDetail struct {
	BillUploadResponse
	SentAt *time.Time `json:"sentAt"` // ส่งครบทุกกลุ่มแล้ว
	Groups []BillGroupTotal `json:"groups"`
}

// BillGroupTotal ยอดของกลุ่มหนึ่งในไฟล์ และสถานะการส่ง
type BillGroupTotal struct {
	ID            string     `json:"id"`
	Name          string     `json:"name"`
	NotifyEnabled bool       `json:"notifyEnabled"`
	BotLeft       bool       `json:"botLeft"`
	SentAt        *time.Time `json:"sentAt"`
	ItemCount     int        `json:"itemCount"`
	TotalSales    float64    `json:"totalSales"` // บาท
	ProfitPct     float64    `json:"profitPct"`
}

type BillUploadSummary struct {
	ID          string     `json:"id"`
	ExpressSourceID string `json:"expressSourceId"`
	BillDate    string     `json:"billDate"`
	FileName    string     `json:"fileName"`
	TotalSales  float64    `json:"totalSales"`
	TotalProfit float64    `json:"totalProfit"`
	ProfitPct   float64    `json:"profitPct"`
	ItemCount   int        `json:"itemCount"`
	SentAt      *time.Time `json:"sentAt"`
}

// BillMessagePreview ข้อความสรุปบิลที่จะส่งเข้า LINE
type BillMessagePreview struct {
	Text string `json:"text"`
}

// BillRepMonth ยอดสะสมเดือนของรหัสหนึ่ง พร้อมยอดรายวัน
type BillRepMonth struct {
	RawCode    string       `json:"rawCode"`
	RawName    string       `json:"rawName"`
	BillCount  int          `json:"billCount"`
	TotalSales float64      `json:"totalSales"` // บาท (หักลดหนี้แล้ว)
	// GrossSales - CreditNoteAmount = TotalSales
	GrossSales       float64 `json:"grossSales"`       // บาท (ก่อนลดหนี้)
	CreditNoteAmount float64 `json:"creditNoteAmount"` // บาท
	Days       []BillRepDay `json:"days"`
}

type BillRepDay struct {
	Date        string  `json:"date"`
	SalesAmount float64 `json:"salesAmount"` // บาท (หักลดหนี้แล้ว)
	BillCount   int     `json:"billCount"`
	GrossSales       float64 `json:"grossSales"`       // บาท (ก่อนลดหนี้)
	CreditNoteAmount float64 `json:"creditNoteAmount"` // บาท
}

// BillUploadRequest ตัวเลือกที่ส่งมาพร้อมไฟล์บิล
type BillUploadRequest struct {
	ExpressSourceID string // ว่างได้ถ้ามี Express ที่เปิดใช้งานชุดเดียว
	Assignments     []BillCodeAssignment
	// SkipNotifyGroupIDs กลุ่มที่แอดมินติ๊กออก ไม่ต้องแจ้งว่าอัปโหลดแล้ว
	SkipNotifyGroupIDs []string
}

// BillCodeAssignment กลุ่มที่แอดมินเลือกให้รหัสที่ไม่ตรงกับเซลล์ในระบบ
type BillCodeAssignment struct {
	RawCode     string `json:"rawCode"`
	LineGroupID string `json:"lineGroupId"`
	NoSend      bool   `json:"noSend"`
}

// BillUploadPlan ผลอ่านไฟล์ก่อนบันทึก ให้แอดมินตรวจและเลือกกลุ่ม
type BillUploadPlan struct {
	ExpressSourceID string          `json:"expressSourceId"`
	ExpressName     string          `json:"expressName"`
	BillDate        string          `json:"billDate"`
	FileName        string          `json:"fileName"`
	TotalSales      float64         `json:"totalSales"` // บาท
	Replaces        bool            `json:"replaces"`   // วันนี้มีไฟล์อยู่แล้ว จะถูกแทนที่
	Warnings        []string        `json:"warnings"`
	Codes           []BillPlanCode  `json:"codes"`
	Groups          []BillPlanGroup `json:"groups"` // กลุ่มที่ใช้ Express นี้
}

type BillPlanCode struct {
	RawCode     string  `json:"rawCode"`
	RawName     string  `json:"rawName"`
	SalesAmount float64 `json:"salesAmount"` // บาท
	RepName     string  `json:"repName"`     // ว่าง = ไม่ตรงกับเซลล์ในระบบ ต้องเลือกกลุ่มเอง
	LineGroupID *string `json:"lineGroupId"`
	NoSend      bool    `json:"noSend"`
	KeptGroup   bool    `json:"keptGroup"` // ใช้กลุ่มเดิมของวันนั้น ไม่ใช่กลุ่มปัจจุบันของเซลล์
}

type BillPlanGroup struct {
	ID            string `json:"id"`
	Name          string `json:"name"`
	NotifyEnabled bool   `json:"notifyEnabled"`
}

// BillSendResult ผลการส่งสรุปแยกกลุ่ม
type BillSendResult struct {
	Sent   []string `json:"sent"`   // ชื่อกลุ่มที่ส่งสำเร็จ
	Failed []string `json:"failed"` // ชื่อกลุ่มที่ส่งไม่สำเร็จ
}
