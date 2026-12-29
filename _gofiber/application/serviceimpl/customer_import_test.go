package serviceimpl

import (
	"fmt"
	"testing"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

func TestPlanCustomerImport(t *testing.T) {
	e1 := models.ExpressSource{BaseModel: models.BaseModel{ID: uuid.New()}, Name: "Express 1"}
	e2 := models.ExpressSource{BaseModel: models.BaseModel{ID: uuid.New()}, Name: "Express 2"}
	list := func(express *models.ExpressSource, prefix string, n int) []models.Customer {
		var out []models.Customer
		for i := 1; i <= n; i++ {
			c := models.Customer{Code: fmt.Sprintf("ก%03d", i), Name: fmt.Sprintf("%s %d", prefix, i), Phones: `[{"phone":"081"}]`}
			if express != nil {
				c.ExpressSourceID = &express.ID
			}
			out = append(out, c)
		}
		return out
	}
	renameOne := list(nil, "ลูกค้า A", 20)
	renameOne[0].Name = "ชื่อใหม่"
	renameOne[1].Name = "ลูกค้า  A 2" // ต่างแค่ช่องว่าง
	renameOne[2].Phones = `[{"phone":"082"}]`

	tests := []struct {
		name                                        string
		file, existing                              []models.Customer
		created, updated, renamed, phones, warnings int
	}{
		{"แก้ชื่อรายเดียว ไม่เตือน", renameOne, list(&e1, "ลูกค้า A", 20), 0, 20, 1, 1, 0},
		{"ไฟล์ของ Express 2 รหัสซ้ำคนละชื่อ", list(nil, "ลูกค้า B", 20), list(&e1, "ลูกค้า A", 20), 0, 20, 20, 0, 1},
		{"ตรงกับ Express 2 ที่มีอยู่แล้ว", list(nil, "ลูกค้า B", 20), append(list(&e1, "ลูกค้า A", 20), list(&e2, "ลูกค้า B", 20)...), 0, 20, 20, 0, 2},
		{"Express ว่าง แต่ไฟล์เป็นของอีกชุด", list(nil, "ลูกค้า B", 20), list(&e2, "ลูกค้า B", 20), 20, 0, 0, 0, 1},
		{"นำเข้าครั้งแรก", list(nil, "ลูกค้า A", 20), nil, 20, 0, 0, 0, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := planCustomerImport(tt.file, tt.existing, &e1, []models.ExpressSource{e1, e2})
			if p.Created != tt.created || p.Updated != tt.updated || p.Renamed != tt.renamed || p.PhoneChanged != tt.phones || len(p.Warnings) != tt.warnings {
				t.Fatalf("got %+v", p)
			}
		})
	}
}
