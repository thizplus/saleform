package serviceimpl

import (
	"context"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

// billServiceImpl แบ่งไฟล์ตามหน้าที่: bill_upload.go (อัปโหลด), bill_routing.go (จัดรหัสเข้ากลุ่ม),
// bill_sending.go (ส่ง LINE), bill_message.go (สร้างข้อความ)
type billServiceImpl struct {
	billRepo       repositories.BillUploadRepository
	repRepo        repositories.SalesRepRepository
	customerRepo   repositories.CustomerRepository
	groupRepo      repositories.LineGroupRepository
	expressRepo    repositories.ExpressSourceRepository
	codeRepo       repositories.ExpressRepCodeRepository
	txManager      ports.TxManager
	lineMessenger  ports.LineMessenger
	summaryService repSummaryProvider
}

// repSummaryProvider ข้อมูลงานจาก LIFF ที่ใช้ประกอบข้อความ
type repSummaryProvider interface {
	GetRepDailySummaries(ctx context.Context, date time.Time) ([]RepDailySummary, error)
}

func NewBillService(
	billRepo repositories.BillUploadRepository,
	repRepo repositories.SalesRepRepository,
	customerRepo repositories.CustomerRepository,
	groupRepo repositories.LineGroupRepository,
	expressRepo repositories.ExpressSourceRepository,
	codeRepo repositories.ExpressRepCodeRepository,
	txManager ports.TxManager,
	lineMessenger ports.LineMessenger,
	summaryService repSummaryProvider,
) *billServiceImpl {
	return &billServiceImpl{
		billRepo:       billRepo,
		repRepo:        repRepo,
		customerRepo:   customerRepo,
		groupRepo:      groupRepo,
		expressRepo:    expressRepo,
		codeRepo:       codeRepo,
		txManager:      txManager,
		lineMessenger:  lineMessenger,
		summaryService: summaryService,
	}
}

func (s *billServiceImpl) GetByID(ctx context.Context, id uuid.UUID) (*dto.BillUploadDetail, error) {
	upload, err := s.billRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	reps, err := s.repRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	repNames := make(map[uuid.UUID]string, len(reps))
	for i := range reps {
		repNames[reps[i].ID] = repDisplayName(&reps[i])
	}
	codes, err := s.codesOfExpress(ctx, billExpressID(upload))
	if err != nil {
		return nil, err
	}
	groups, err := s.groupTotals(ctx, upload)
	if err != nil {
		return nil, err
	}

	items := make([]dto.BillItemResponse, 0, len(upload.Items))
	for _, item := range upload.Items {
		name := item.RawName
		if item.MatchedRepID != nil && repNames[*item.MatchedRepID] != "" {
			name = repNames[*item.MatchedRepID]
		}
		items = append(items, dto.BillItemResponse{
			ID:               item.ID.String(),
			RawName:          item.RawName,
			RawCode:          item.RawCode,
			MatchedRepID:     uuidString(item.MatchedRepID),
			RepNickname:      name,
			LineGroupID:      uuidString(item.LineGroupID),
			NoSend:           item.LineGroupID == nil && codes[item.RawCode].NoSend,
			Deposit:          toBaht(item.Deposit),
			SalesAmount:      toBaht(item.SalesAmount),
			Cost:             toBaht(item.Cost),
			Profit:           toBaht(item.Profit),
			ProfitPct:        item.ProfitPct,
			BillCount:        item.BillCount,
			CreditNoteCount:  item.CreditNoteCount,
			CreditNoteAmount: toBaht(item.CreditNoteAmount),
		})
	}

	return &dto.BillUploadDetail{
		BillUploadResponse: dto.BillUploadResponse{
			ID:              upload.ID.String(),
			ExpressSourceID: billExpressID(upload).String(),
			BillDate:        upload.BillDate.Format("2006-01-02"),
			DateFrom:        upload.DateFrom.Format("2006-01-02"),
			DateTo:          upload.DateTo.Format("2006-01-02"),
			FileName:        upload.FileName,
			TotalSales:      toBaht(upload.TotalSales),
			TotalCost:       toBaht(upload.TotalCost),
			TotalProfit:     toBaht(upload.TotalProfit),
			ProfitPct:       upload.ProfitPct,
			ItemCount:       len(items),
			Items:           items,
		},
		SentAt: upload.SentAt,
		Groups: groups,
	}, nil
}

// groupTotals ยอดและสถานะการส่งของแต่ละกลุ่มที่มียอดในไฟล์
func (s *billServiceImpl) groupTotals(ctx context.Context, upload *models.BillUpload) ([]dto.BillGroupTotal, error) {
	groups, err := s.groupsInBill(ctx, upload)
	if err != nil {
		return nil, err
	}
	sentAt, err := s.billRepo.ListGroupSends(ctx, upload.ID)
	if err != nil {
		return nil, err
	}
	totals := make([]dto.BillGroupTotal, 0, len(groups))
	for _, g := range groups {
		view := billForGroup(upload, &g.ID)
		total := dto.BillGroupTotal{
			ID:            g.ID.String(),
			Name:          groupDisplayName(&g),
			NotifyEnabled: g.NotifyEnabled,
			BotLeft:       g.LeftAt != nil,
			ItemCount:     len(view.Items),
			TotalSales:    toBaht(view.TotalSales),
			ProfitPct:     view.ProfitPct,
		}
		if at, ok := sentAt[g.ID]; ok {
			total.SentAt = &at
		}
		totals = append(totals, total)
	}
	return totals, nil
}

func (s *billServiceImpl) ListByMonth(ctx context.Context, year, month int) ([]dto.BillUploadSummary, error) {
	uploads, err := s.billRepo.ListByMonth(ctx, year, month)
	if err != nil {
		return nil, err
	}

	result := make([]dto.BillUploadSummary, 0, len(uploads))
	for _, u := range uploads {
		result = append(result, dto.BillUploadSummary{
			ID:              u.ID.String(),
			ExpressSourceID: billExpressID(&u).String(),
			BillDate:        u.BillDate.Format("2006-01-02"),
			FileName:        u.FileName,
			TotalSales:      toBaht(u.TotalSales),
			TotalProfit:     toBaht(u.TotalProfit),
			ProfitPct:       u.ProfitPct,
			ItemCount:       len(u.Items),
			SentAt:          u.SentAt,
		})
	}
	return result, nil
}

func (s *billServiceImpl) Delete(ctx context.Context, id uuid.UUID) error {
	return s.txManager.WithTx(ctx, func(txCtx context.Context) error {
		return s.billRepo.Delete(txCtx, id)
	})
}

func (s *billServiceImpl) MonthByRep(ctx context.Context, to time.Time, expressSourceID string, groupID *uuid.UUID) ([]dto.BillRepMonth, error) {
	express, err := resolveExpress(ctx, s.expressRepo, expressSourceID)
	if err != nil {
		return nil, err
	}
	from := time.Date(to.Year(), to.Month(), 1, 0, 0, 0, 0, time.UTC)
	rows, err := s.billRepo.ListDailySalesByRep(ctx, express.ID, groupID, from, to)
	if err != nil {
		return nil, err
	}
	return groupMonthByRep(rows), nil
}

// groupMonthByRep รวมแถวรายวัน (เรียงตามรหัสแล้ว) เป็นรายเซลล์ — บวกเป็นสตางค์ก่อนแปลงเป็นบาท
func groupMonthByRep(rows []repositories.RepDailySales) []dto.BillRepMonth {
	result := make([]dto.BillRepMonth, 0)
	var total, credit int64
	for _, r := range rows {
		if len(result) == 0 || result[len(result)-1].RawCode != r.RawCode {
			result = append(result, dto.BillRepMonth{RawCode: r.RawCode})
			total, credit = 0, 0
		}
		rep := &result[len(result)-1]
		total += r.SalesAmount
		credit += r.CreditNoteAmount
		rep.RawName = r.RawName
		rep.BillCount += r.BillCount
		rep.TotalSales = toBaht(total)
		rep.GrossSales = toBaht(total + credit)
		rep.CreditNoteAmount = toBaht(credit)
		rep.Days = append(rep.Days, dto.BillRepDay{
			Date:             r.BillDate.Format("2006-01-02"),
			SalesAmount:      toBaht(r.SalesAmount),
			BillCount:        r.BillCount,
			GrossSales:       toBaht(r.SalesAmount + r.CreditNoteAmount),
			CreditNoteAmount: toBaht(r.CreditNoteAmount),
		})
	}
	return result
}

// ─── helpers ───

func toBaht(satang int64) float64 { return float64(satang) / 100 }

func uuidString(id *uuid.UUID) *string {
	if id == nil {
		return nil
	}
	s := id.String()
	return &s
}

func billExpressID(upload *models.BillUpload) uuid.UUID {
	if upload.ExpressSourceID == nil {
		return uuid.Nil
	}
	return *upload.ExpressSourceID
}

func groupDisplayName(group *models.LineGroup) string {
	if group.GroupName != "" {
		return group.GroupName
	}
	return "กลุ่มไม่มีชื่อ"
}
