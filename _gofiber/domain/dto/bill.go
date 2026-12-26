package dto

import "time"

type BillItemResponse struct {
	ID           string  `json:"id"`
	RawName      string  `json:"rawName"`
	RawCode      string  `json:"rawCode"`
	MatchedRepID *string `json:"matchedRepId"`
	RepNickname  string  `json:"repNickname"`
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
	SentAt *time.Time `json:"sentAt"`
}

type BillUploadSummary struct {
	ID          string     `json:"id"`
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
