package dto

import (
	"line-sales-api/domain/models"
	"time"
)

type CustomerItem struct {
	ID          string                 `json:"id"`
	Code        string                 `json:"code"`
	Name        string                 `json:"name"`
	Phones      []models.CustomerPhone `json:"phones"`
	RepCode     string                 `json:"repCode"`
	Note        string                 `json:"note"`
	FirstSeenAt *time.Time             `json:"firstSeenAt"`
	IsComplete  bool                   `json:"isComplete"` // มีชื่อ = complete
	UpdatedAt   time.Time              `json:"updatedAt"`
}

type CustomerListFilter struct {
	Search   string `query:"q"`
	RepCode  string `query:"repCode"`
	ExpressSourceID string `query:"expressSourceId"`
	Tab      string `query:"tab"` // all, complete, incomplete
	Page     int    `query:"page"`
	Limit    int    `query:"limit"`
}

type CustomerListResponse struct {
	Customers []CustomerItem `json:"customers"`
	Total     int64          `json:"total"`
	Page      int            `json:"page"`
	Limit     int            `json:"limit"`
}

type CustomerImportResponse struct {
	Created int `json:"created"`
	Updated int `json:"updated"`
	Total   int `json:"total"`
}

// CustomerImportPlan ผลตรวจไฟล์ลูกค้าก่อนนำเข้า
type CustomerImportPlan struct {
	ExpressSourceID string `json:"expressSourceId"`
	ExpressName     string `json:"expressName"`
	Total           int    `json:"total"`
	Created         int    `json:"created"`
	Updated         int    `json:"updated"`      // รหัสที่มีอยู่แล้ว
	Renamed         int    `json:"renamed"`      // รหัสเดิมแต่ชื่อเปลี่ยน
	PhoneChanged    int    `json:"phoneChanged"` // รหัสเดิมแต่เบอร์เปลี่ยน
	// Changes ตัวอย่างชื่อที่จะเปลี่ยน (ไม่ครบทุกราย)
	Changes []CustomerNameChange `json:"changes"`
	// Warnings มีเมื่อไฟล์น่าจะเป็นของ Express อื่น
	Warnings []string `json:"warnings"`
}

type CustomerNameChange struct {
	Code    string `json:"code"`
	OldName string `json:"oldName"`
	NewName string `json:"newName"`
}

type UpdateCustomerRequest struct {
	Name    *string                 `json:"name"`
	Phones  *[]models.CustomerPhone `json:"phones"`
	RepCode *string                 `json:"repCode"`
	Note    *string                 `json:"note"`
}
