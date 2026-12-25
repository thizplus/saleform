package serviceimpl

import (
	"testing"
	"time"

	"line-sales-api/domain/models"
)

func TestCarryAdminHidden(t *testing.T) {
	now := time.Now()
	old := []models.Contact{
		{Name: "สมชาย", Phone: "0811111111", AdminHiddenAt: &now},
		{Name: "สมหญิง", Phone: "0822222222"},
		{Name: "ช่างเอก", Phone: "0833333333", AdminHiddenAt: &now},
		{Name: "ช่างโท", Phone: "0833333333"},
		{Name: "ไม่มีเบอร์", AdminHiddenAt: &now},
	}
	tests := []struct {
		name, phone string
		hidden      bool
	}{
		{"สมชาย (แก้ชื่อ)", "0811111111", true},
		{"สมหญิง", "0822222222", false},
		{"ช่างโท", "0833333333", false}, // เบอร์เดียวกันแต่คนละคน
		{"ช่างเอก", "0833333333", true},
		{"ไม่มีเบอร์", "", true},
		{"คนใหม่ไม่มีเบอร์", "", false},
		{"คนใหม่", "0899999999", false},
	}
	updated := make([]*models.Contact, 0, len(tests))
	for _, tt := range tests {
		updated = append(updated, &models.Contact{Name: tt.name, Phone: tt.phone})
	}
	carryAdminHidden(old, updated)
	for i, tt := range tests {
		if got := updated[i].AdminHiddenAt != nil; got != tt.hidden {
			t.Errorf("%s: hidden=%v want %v", tt.name, got, tt.hidden)
		}
	}
}
