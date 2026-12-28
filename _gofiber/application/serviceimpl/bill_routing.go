package serviceimpl

import (
	"context"
	"fmt"
	"math"
	"strings"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

// billRouting ข้อมูลที่ใช้ตัดสินว่ารหัสในไฟล์เป็นของเซลล์คนไหนและกลุ่มไหน — เฉพาะ Express ชุดเดียว
type billRouting struct {
	groups        map[uuid.UUID]models.LineGroup // กลุ่มที่ใช้ Express นี้
	repByCode     map[string]*models.SalesRep
	repByNickname map[string]*models.SalesRep
	codes         map[string]models.ExpressRepCode
	// previous กลุ่มของรหัสในไฟล์เดิมของวันนั้น (เฉพาะวันที่ผ่านมาแล้ว) ให้ยอดเก่าอยู่กลุ่มเดิมแม้เซลล์ย้ายกลุ่ม
	previous    map[string]uuid.UUID
	assignments map[string]dto.BillCodeAssignment
}

// billTarget ผลการจัดรหัสหนึ่งเข้ากลุ่ม (groupID nil และ !noSend = ยังไม่ได้เลือก)
type billTarget struct {
	rep       *models.SalesRep
	groupID   *uuid.UUID
	noSend    bool
	keptGroup bool
}

// setReps เก็บเฉพาะเซลล์ในกลุ่มที่ใช้ Express นี้ — รหัสเดียวกันใน Express อื่นอาจเป็นคนละคน
func (r *billRouting) setReps(reps []models.SalesRep) {
	r.repByCode = make(map[string]*models.SalesRep)
	r.repByNickname = make(map[string]*models.SalesRep)
	for i := range reps {
		rep := &reps[i]
		if rep.LineGroupID == nil {
			continue
		}
		if _, ok := r.groups[*rep.LineGroupID]; !ok {
			continue
		}
		if rep.EmployeeCode != "" {
			r.repByCode[rep.EmployeeCode] = rep
		}
		if rep.Nickname != "" {
			r.repByNickname[strings.ToLower(rep.Nickname)] = rep
		}
	}
}

func (r *billRouting) resolve(item ParsedBillItem) billTarget {
	previous, hasPrevious := r.previous[item.RepCode]
	if hasPrevious {
		_, hasPrevious = r.groups[previous]
	}

	rep := r.repByCode[item.RepCode]
	if rep == nil && item.Nickname != "" {
		rep = r.repByNickname[strings.ToLower(item.Nickname)]
	}
	if rep != nil {
		if hasPrevious && previous != *rep.LineGroupID {
			return billTarget{rep: rep, groupID: &previous, keptGroup: true}
		}
		return billTarget{rep: rep, groupID: rep.LineGroupID}
	}

	if a, ok := r.assignments[item.RepCode]; ok {
		if a.NoSend {
			return billTarget{noSend: true}
		}
		if id := r.validGroup(parseUUID(a.LineGroupID)); id != nil {
			return billTarget{groupID: id}
		}
	}
	if hasPrevious {
		return billTarget{groupID: &previous}
	}
	code := r.codes[item.RepCode]
	return billTarget{groupID: r.validGroup(code.LineGroupID), noSend: code.NoSend}
}

func (r *billRouting) validGroup(id *uuid.UUID) *uuid.UUID {
	if id == nil {
		return nil
	}
	if _, ok := r.groups[*id]; !ok {
		return nil
	}
	return id
}

func (s *billServiceImpl) codesOfExpress(ctx context.Context, expressID uuid.UUID) (map[string]models.ExpressRepCode, error) {
	all, err := s.codeRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	codes := make(map[string]models.ExpressRepCode)
	for _, c := range all {
		if c.ExpressSourceID == expressID {
			codes[c.RawCode] = c
		}
	}
	return codes, nil
}

// groupsInBill กลุ่มที่มียอดในไฟล์ เรียงตามรหัสที่พบก่อน (ไม่รวมกลุ่มที่ลบแล้ว)
func (s *billServiceImpl) groupsInBill(ctx context.Context, upload *models.BillUpload) ([]models.LineGroup, error) {
	all, err := s.groupRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	byID := make(map[uuid.UUID]models.LineGroup, len(all))
	for _, g := range all {
		byID[g.ID] = g
	}
	var groups []models.LineGroup
	for _, item := range upload.Items {
		if item.LineGroupID == nil {
			continue
		}
		if g, ok := byID[*item.LineGroupID]; ok {
			groups = append(groups, g)
			delete(byID, g.ID)
		}
	}
	return groups, nil
}

// billForGroup ไฟล์เดียวกันแต่เหลือเฉพาะยอดของกลุ่ม และคำนวณยอดรวมกับ % ใหม่ (nil = ทั้งไฟล์)
func billForGroup(upload *models.BillUpload, groupID *uuid.UUID) *models.BillUpload {
	if groupID == nil {
		return upload
	}
	view := *upload
	view.Items = nil
	for _, item := range upload.Items {
		if item.LineGroupID != nil && *item.LineGroupID == *groupID {
			view.Items = append(view.Items, item)
		}
	}
	// ทั้งไฟล์เป็นของกลุ่มเดียว ใช้ยอดท้ายไฟล์จาก Express ตรง ๆ
	if len(view.Items) == len(upload.Items) {
		return &view
	}
	view.TotalSales, view.TotalCost, view.TotalProfit = 0, 0, 0
	for _, item := range view.Items {
		view.TotalSales += item.SalesAmount
		view.TotalCost += item.Cost
		view.TotalProfit += item.Profit
	}
	view.ProfitPct = profitPct(view.TotalProfit, view.TotalSales)
	return &view
}

// profitPct สูตรเดียวกับ Express: กำไร ÷ ยอดขาย
func profitPct(profit, sales int64) float64 {
	if sales == 0 {
		return 0
	}
	return math.Round(float64(profit)/float64(sales)*10000) / 100
}

// expressWarnings เตือนเมื่อรหัสหรือชื่อในไฟล์ไม่เหมือนที่ Express ชุดนี้เคยอัป กันเลือก Express ผิด
func expressWarnings(items []ParsedBillItem, express *models.ExpressSource, sources []models.ExpressSource, codes []models.ExpressRepCode) []string {
	known := make(map[uuid.UUID]map[string]string) // Express → รหัส → ชื่อ
	for _, c := range codes {
		if known[c.ExpressSourceID] == nil {
			known[c.ExpressSourceID] = make(map[string]string)
		}
		known[c.ExpressSourceID][c.RawCode] = c.RawName
	}
	sameCount := func(id uuid.UUID) int {
		n := 0
		for _, item := range items {
			if name, ok := known[id][item.RepCode]; ok && name == item.FullName {
				n++
			}
		}
		return n
	}

	warnings := []string{}
	own := sameCount(express.ID)
	for _, src := range sources {
		if src.ID == express.ID {
			continue
		}
		if n := sameCount(src.ID); n > own {
			warnings = append(warnings, fmt.Sprintf("ไฟล์นี้น่าจะเป็นของ %s (รหัสและชื่อตรงกัน %d จาก %d คน)", src.Name, n, len(items)))
		}
	}

	if len(known[express.ID]) == 0 {
		return warnings // ไฟล์แรกของ Express นี้ ยังไม่มีอะไรให้เทียบ
	}
	var added []string
	for _, item := range items {
		name, ok := known[express.ID][item.RepCode]
		if !ok {
			added = append(added, fmt.Sprintf("%s %s", item.RepCode, item.FullName))
		} else if name != item.FullName {
			warnings = append(warnings, fmt.Sprintf("รหัส %s เคยเป็น %s แต่ไฟล์นี้เป็น %s", item.RepCode, name, item.FullName))
		}
	}
	if len(added) > 0 {
		warnings = append(warnings, fmt.Sprintf("รหัสที่ไม่เคยพบใน %s: %s", express.Name, strings.Join(added, ", ")))
	}
	return warnings
}
