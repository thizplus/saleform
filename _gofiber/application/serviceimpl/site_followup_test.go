package serviceimpl

import (
	"context"
	"strings"
	"testing"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

type followUpSiteRepo struct {
	repositories.SiteRepository
	site *models.Site
}

func (r *followUpSiteRepo) GetByCode(context.Context, string) (*models.Site, error) {
	return r.site, nil
}
func (r *followUpSiteRepo) Update(context.Context, *models.Site) error { return nil }

type followUpReportRepo struct {
	repositories.SiteReportRepository
	saved *models.SiteReport
}

func (r *followUpReportRepo) Create(_ context.Context, report *models.SiteReport) error {
	r.saved = report
	return nil
}

type followUpMediaRepo struct {
	repositories.MediaFileRepository
	uploader uuid.UUID
}

func (r *followUpMediaRepo) UpdateReportIDByOwner(_ context.Context, _ []uuid.UUID, _ uuid.UUID, uploader uuid.UUID) error {
	r.uploader = uploader
	return nil
}
func (r *followUpMediaRepo) GetByReportID(context.Context, uuid.UUID) ([]models.MediaFile, error) {
	return nil, nil
}

type followUpContactRepo struct{ repositories.ContactRepository }

func (followUpContactRepo) GetBySiteID(context.Context, uuid.UUID) ([]models.Contact, error) {
	return nil, nil
}

type followUpRepRepo struct {
	repositories.SalesRepRepository
	reps map[uuid.UUID]*models.SalesRep
}

func (r followUpRepRepo) GetByID(_ context.Context, id uuid.UUID) (*models.SalesRep, error) {
	return r.reps[id], nil
}

type followUpTx struct{ ports.TxManager }

func (followUpTx) WithTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func TestFollowUpRecorder(t *testing.T) {
	owner, admin := uuid.New(), uuid.New()
	date := "2026-12-31"
	req := &dto.CreateFollowUpRequest{Note: "โทรแล้ว", Status: "following", NextFollowUpDate: &date, PhotoIDs: []string{uuid.NewString()}}

	setup := func() (*siteServiceImpl, *followUpReportRepo, *followUpMediaRepo) {
		reports, media := &followUpReportRepo{}, &followUpMediaRepo{}
		return &siteServiceImpl{
			siteRepo:    &followUpSiteRepo{site: &models.Site{BaseModel: models.BaseModel{ID: uuid.New()}, SiteCode: "1", OwnerRepID: owner}},
			reportRepo:  reports,
			mediaRepo:   media,
			contactRepo: followUpContactRepo{},
			salesRepRepo: followUpRepRepo{reps: map[uuid.UUID]*models.SalesRep{
				owner: {Nickname: "เซลล์"}, admin: {Nickname: "แอดมิน"},
			}},
			txManager: followUpTx{},
		}, reports, media
	}

	t.Run("แอดมินกรอกแทน", func(t *testing.T) {
		s, reports, media := setup()
		resp, err := s.AdminFollowUp(context.Background(), admin, "1", req)
		if err != nil {
			t.Fatal(err)
		}
		if reports.saved.RepID != owner || reports.saved.RecordedByRepID == nil || *reports.saved.RecordedByRepID != admin {
			t.Fatalf("report rep=%v recorded=%v", reports.saved.RepID, reports.saved.RecordedByRepID)
		}
		if media.uploader != admin {
			t.Fatal("รูปต้องผูกด้วยคนที่อัปโหลด")
		}
		text, _ := resp.ChatMessages[0]["text"].(string)
		if resp.Report.RecordedBy != "แอดมิน" || !strings.Contains(text, "เซลล์ (บันทึกโดย แอดมิน)") {
			t.Fatalf("recordedBy=%q text=%q", resp.Report.RecordedBy, text)
		}
	})

	t.Run("เจ้าของกรอกเอง", func(t *testing.T) {
		s, reports, media := setup()
		resp, err := s.AddFollowUp(context.Background(), owner, "1", req)
		if err != nil {
			t.Fatal(err)
		}
		if reports.saved.RecordedByRepID != nil || resp.Report.RecordedBy != "" || media.uploader != owner {
			t.Fatal("เจ้าของกรอกเองต้องไม่มีชื่อผู้บันทึก")
		}
	})

	t.Run("คนอื่นที่ไม่ใช่แอดมินทำไม่ได้", func(t *testing.T) {
		s, reports, _ := setup()
		if _, err := s.AddFollowUp(context.Background(), admin, "1", req); err == nil || reports.saved != nil {
			t.Fatal("ต้องถูกปฏิเสธ")
		}
	})
}
