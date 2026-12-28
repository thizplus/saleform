package serviceimpl

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

func newRouting(groups []models.LineGroup, reps []models.SalesRep) *billRouting {
	r := &billRouting{groups: make(map[uuid.UUID]models.LineGroup), codes: make(map[string]models.ExpressRepCode)}
	for _, g := range groups {
		r.groups[g.ID] = g
	}
	r.setReps(reps)
	return r
}

func TestRoutingResolve(t *testing.T) {
	groupA, groupB, otherExpress := uuid.New(), uuid.New(), uuid.New()
	r := newRouting(
		[]models.LineGroup{{BaseModel: models.BaseModel{ID: groupA}}, {BaseModel: models.BaseModel{ID: groupB}}},
		[]models.SalesRep{
			{BaseModel: models.BaseModel{ID: uuid.New()}, EmployeeCode: "210", Nickname: "A", LineGroupID: &groupB},
			// รหัสเดียวกันแต่อยู่กลุ่มของ Express อื่น ต้องไม่ถูกจับคู่
			{BaseModel: models.BaseModel{ID: uuid.New()}, EmployeeCode: "211", Nickname: "ฝน", LineGroupID: &otherExpress},
			{BaseModel: models.BaseModel{ID: uuid.New()}, EmployeeCode: "212"},
		},
	)
	r.codes["101"] = models.ExpressRepCode{LineGroupID: &groupA}
	r.codes["301"] = models.ExpressRepCode{NoSend: true}
	r.codes["102"] = models.ExpressRepCode{LineGroupID: &otherExpress} // กลุ่มเปลี่ยนไปใช้ Express อื่นแล้ว

	check := func(name, code string, wantGroup *uuid.UUID, wantNoSend, wantRep bool) {
		t.Helper()
		got := r.resolve(ParsedBillItem{RepCode: code, Nickname: map[string]string{"211": "ฝน"}[code]})
		if (got.groupID == nil) != (wantGroup == nil) || (wantGroup != nil && *got.groupID != *wantGroup) || got.noSend != wantNoSend || (got.rep != nil) != wantRep {
			t.Errorf("%s: %+v", name, got)
		}
	}
	check("rep uses own group", "210", &groupB, false, true)
	check("rep of another Express", "211", nil, false, false)
	check("rep without group", "212", nil, false, false)
	check("saved code", "101", &groupA, false, false)
	check("no-send code", "301", nil, true, false)
	check("saved group no longer in Express", "102", nil, false, false)

	r.assignments = map[string]dto.BillCodeAssignment{
		"101": {RawCode: "101", LineGroupID: groupB.String()},
		"102": {RawCode: "102", LineGroupID: otherExpress.String()},
		"210": {RawCode: "210", LineGroupID: groupA.String()},
	}
	check("admin choice wins", "101", &groupB, false, false)
	check("cannot choose group of another Express", "102", nil, false, false)
	check("rep group cannot be overridden", "210", &groupB, false, true)

	r.assignments = nil
	r.previous = map[string]uuid.UUID{"210": groupA, "101": groupB}
	check("past day keeps old group of rep", "210", &groupA, false, true)
	check("past day keeps old group of code", "101", &groupB, false, false)
	if !r.resolve(ParsedBillItem{RepCode: "210"}).keptGroup {
		t.Error("keptGroup should be set")
	}
}

func TestBillForGroup(t *testing.T) {
	a, b := uuid.New(), uuid.New()
	upload := &models.BillUpload{
		TotalSales: 1100, TotalCost: 700, TotalProfit: 400, ProfitPct: 36.36,
		Items: []models.BillItem{
			{RawCode: "210", LineGroupID: &a, SalesAmount: 300, Cost: 200, Profit: 100},
			{RawCode: "211", LineGroupID: &b, SalesAmount: 900, Cost: 500, Profit: 400},
			{RawCode: "301", SalesAmount: -100, Profit: -100},
		},
	}
	va, vb := billForGroup(upload, &a), billForGroup(upload, &b)
	if len(va.Items) != 1 || va.TotalSales != 300 || va.ProfitPct != 33.33 {
		t.Errorf("group a = %+v", va)
	}
	if vb.TotalSales != 900 || vb.TotalCost != 500 || vb.ProfitPct != 44.44 {
		t.Errorf("group b = %+v", vb)
	}
	if va.TotalSales+vb.TotalSales+upload.Items[2].SalesAmount != upload.TotalSales {
		t.Error("groups + unassigned must equal the file total")
	}
	if len(upload.Items) != 3 || upload.TotalSales != 1100 {
		t.Error("original must not change")
	}
}

func TestExpressWarnings(t *testing.T) {
	e1 := models.ExpressSource{BaseModel: models.BaseModel{ID: uuid.New()}, Name: "Express 1"}
	e2 := models.ExpressSource{BaseModel: models.BaseModel{ID: uuid.New()}, Name: "Express 2"}
	sources := []models.ExpressSource{e1, e2}
	codes := []models.ExpressRepCode{
		{ExpressSourceID: e1.ID, RawCode: "210", RawName: "A"},
		{ExpressSourceID: e1.ID, RawCode: "211", RawName: "B"},
	}
	same := []ParsedBillItem{{RepCode: "210", FullName: "A"}, {RepCode: "211", FullName: "B"}}

	if w := expressWarnings(same, &e1, sources, codes); len(w) != 0 {
		t.Errorf("same people: %v", w)
	}
	if w := expressWarnings(same, &e2, sources, codes); len(w) != 1 || !strings.Contains(w[0], "Express 1") {
		t.Errorf("wrong Express: %v", w)
	}
	changed := []ParsedBillItem{{RepCode: "210", FullName: "X"}, {RepCode: "299", FullName: "Y"}}
	if w := expressWarnings(changed, &e1, sources, codes); len(w) != 2 {
		t.Errorf("changed name and new code: %v", w)
	}
	first := []ParsedBillItem{{RepCode: "210", FullName: "X"}}
	if w := expressWarnings(first, &e2, sources, codes); len(w) != 0 {
		t.Errorf("first file of a new Express: %v", w)
	}
}

func TestSetExpressPrefixes(t *testing.T) {
	src := &models.ExpressSource{StorePrefix: "1", SpecialPrefix: "3"}
	str := func(s string) *string { return &s }
	if err := setExpressPrefixes(src, str(""), nil); err != nil || src.StorePrefix != "" || src.SpecialPrefix != "3" {
		t.Errorf("clear store: %v %+v", err, src)
	}
	if setExpressPrefixes(src, str("3"), nil) == nil || setExpressPrefixes(src, str("x"), nil) == nil {
		t.Error("same or non-numeric prefix must fail")
	}
	if hasPrefix("101", "") {
		t.Error("empty prefix must match nothing")
	}
}

func TestIsOtherGroup(t *testing.T) {
	a, b := uuid.New(), uuid.New()
	if isOtherGroup(&a, &a) || isOtherGroup(nil, &a) || isOtherGroup(&a, nil) || !isOtherGroup(&a, &b) {
		t.Error("isOtherGroup")
	}
}

// ─── ส่งแยกกลุ่ม ───

type fakeBillRepo struct {
	repositories.BillUploadRepository
	upload *models.BillUpload
	sends  map[uuid.UUID]time.Time
	done   bool
}

func (r *fakeBillRepo) GetByID(context.Context, uuid.UUID) (*models.BillUpload, error) {
	return r.upload, nil
}
func (r *fakeBillRepo) FindByDate(_ context.Context, expressID uuid.UUID, date time.Time) (*models.BillUpload, error) {
	if *r.upload.ExpressSourceID != expressID || !r.upload.BillDate.Equal(date) {
		return nil, nil
	}
	return r.upload, nil
}
func (r *fakeBillRepo) ListGroupSends(context.Context, uuid.UUID) (map[uuid.UUID]time.Time, error) {
	return r.sends, nil
}
func (r *fakeBillRepo) MarkGroupSent(_ context.Context, _, groupID uuid.UUID, at time.Time) error {
	r.sends[groupID] = at
	return nil
}
func (r *fakeBillRepo) UpdateSentAt(context.Context, uuid.UUID, time.Time) error {
	r.done = true
	return nil
}
func (r *fakeBillRepo) GetMTDSalesByRep(context.Context, uuid.UUID, time.Time) (map[string]int64, error) {
	return nil, nil
}

type fakeGroupList struct {
	repositories.LineGroupRepository
	groups []models.LineGroup
}

func (r *fakeGroupList) List(context.Context) ([]models.LineGroup, error) { return r.groups, nil }

type fakeCustomers struct {
	repositories.CustomerRepository
}

func (fakeCustomers) FirstSeenByCode(context.Context, uuid.UUID) (map[string]*time.Time, error) {
	return nil, nil
}

type fakeExpress struct {
	repositories.ExpressSourceRepository
}

func (fakeExpress) GetByID(context.Context, uuid.UUID) (*models.ExpressSource, error) {
	return &models.ExpressSource{StorePrefix: "1", SpecialPrefix: "3"}, nil
}

type noReps struct{}

func (noReps) GetRepDailySummaries(context.Context, time.Time) ([]RepDailySummary, error) {
	return nil, nil
}

type recordingMessenger struct {
	ports.LineMessenger
	sent   map[string][]string
	failTo string
}

func (m *recordingMessenger) PushMessage(_ context.Context, to string, messages ...any) error {
	if to == m.failTo {
		return errors.New("LINE API error 400")
	}
	m.sent[to] = append(m.sent[to], messages[0].(map[string]any)["text"].(string))
	return nil
}

func TestSendPerGroup(t *testing.T) {
	express := uuid.New()
	loc, _ := time.LoadLocation("Asia/Bangkok")
	now := time.Date(2026, 12, 28, 18, 0, 0, 0, loc)
	ga := models.LineGroup{BaseModel: models.BaseModel{ID: uuid.New()}, GroupID: "CA", GroupName: "A", ExpressSourceID: &express, NotifyEnabled: true, SummaryTime: "18:00"}
	gb := models.LineGroup{BaseModel: models.BaseModel{ID: uuid.New()}, GroupID: "CB", GroupName: "B", ExpressSourceID: &express, NotifyEnabled: true, SummaryTime: "18:30"}
	off := models.LineGroup{BaseModel: models.BaseModel{ID: uuid.New()}, GroupID: "COFF", GroupName: "OFF", ExpressSourceID: &express, SummaryTime: "18:00"}

	setup := func() (*billServiceImpl, *fakeBillRepo, *recordingMessenger) {
		bills := &fakeBillRepo{sends: map[uuid.UUID]time.Time{}, upload: &models.BillUpload{
			BaseModel: models.BaseModel{ID: uuid.New()}, ExpressSourceID: &express, BillDate: bangkokDate(now),
			Items: []models.BillItem{
				{RawCode: "210", RawName: "Alpha", LineGroupID: &ga.ID, SalesAmount: 1000},
				{RawCode: "211", RawName: "Bravo", LineGroupID: &gb.ID, SalesAmount: 2000},
				{RawCode: "213", RawName: "Off", LineGroupID: &off.ID, SalesAmount: 4000},
				{RawCode: "214", RawName: "Nobody", SalesAmount: 8000},
			},
		}}
		line := &recordingMessenger{sent: map[string][]string{}}
		return &billServiceImpl{
			billRepo: bills, groupRepo: &fakeGroupList{groups: []models.LineGroup{ga, gb, off}},
			customerRepo: fakeCustomers{}, expressRepo: fakeExpress{}, lineMessenger: line, summaryService: noReps{},
		}, bills, line
	}
	ctx := context.Background()

	s, bills, line := setup()
	if _, err := s.SendToLINE(ctx, uuid.New(), nil); err != nil {
		t.Fatal(err)
	}
	if len(line.sent) != 2 || !bills.done {
		t.Fatalf("sent = %v done = %v", line.sent, bills.done)
	}
	if msg := line.sent["CA"][0]; !strings.Contains(msg, "Alpha") || strings.Contains(msg, "Bravo") || strings.Contains(msg, "Nobody") || !strings.Contains(msg, "ยอดสุทธิ: 10 ฿") {
		t.Errorf("group A message leaks or wrong total:\n%s", msg)
	}

	// กลุ่มหนึ่งส่งไม่ผ่าน อีกกลุ่มต้องได้รับ และยังไม่ถือว่าส่งครบ
	s, bills, line = setup()
	line.failTo = "CA"
	res, err := s.SendToLINE(ctx, uuid.New(), nil)
	if err != nil || len(res.Sent) != 1 || res.Failed[0] != "A" || len(line.sent["CB"]) != 1 || bills.done {
		t.Errorf("partial failure: %+v %v done=%v", res, err, bills.done)
	}

	// ส่งลองให้กลุ่มที่ยังไม่เปิดแจ้งเตือนได้เมื่อระบุกลุ่ม
	s, _, line = setup()
	if _, err := s.SendToLINE(ctx, uuid.New(), &off.ID); err != nil || len(line.sent) != 1 || len(line.sent["COFF"]) != 1 {
		t.Errorf("explicit group: %v %v", line.sent, err)
	}

	// ตั้งเวลา: เฉพาะกลุ่มที่ถึงเวลาและเปิดอยู่ ไม่ส่งซ้ำ
	s, _, line = setup()
	s.SendDue(ctx, now)
	s.SendDue(ctx, now)
	if len(line.sent) != 1 || len(line.sent["CA"]) != 1 {
		t.Errorf("18:00: %v", line.sent)
	}
	s.SendDue(ctx, now.Add(30*time.Minute))
	if len(line.sent["CB"]) != 1 {
		t.Errorf("18:30: %v", line.sent)
	}
	s.SendDue(ctx, now.Add(24*time.Hour))
	if len(line.sent["CA"]) != 1 {
		t.Error("must not send yesterday's file")
	}
}
