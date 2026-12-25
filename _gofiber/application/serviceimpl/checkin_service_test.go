package serviceimpl

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

type fakeCheckInRepo struct {
	repositories.CheckInRepository
	today, last *models.DailyCheckIn
}

func (f *fakeCheckInRepo) GetByRepAndDate(context.Context, uuid.UUID, time.Time) (*models.DailyCheckIn, error) {
	if f.today == nil {
		return nil, errors.New("not found")
	}
	return f.today, nil
}

func (f *fakeCheckInRepo) GetLastDrivingBefore(context.Context, uuid.UUID, time.Time) (*models.DailyCheckIn, error) {
	if f.last == nil {
		return nil, errors.New("not found")
	}
	return f.last, nil
}

func (f *fakeCheckInRepo) Create(_ context.Context, c *models.DailyCheckIn) error {
	f.today = c
	return nil
}

func (f *fakeCheckInRepo) Update(_ context.Context, c *models.DailyCheckIn) error {
	f.today = c
	return nil
}

type fakeRepRepo struct {
	repositories.SalesRepRepository
}

func (fakeRepRepo) GetByID(context.Context, uuid.UUID) (*models.SalesRep, error) {
	return nil, errors.New("not found")
}

func newTestService(repo *fakeCheckInRepo) *checkInServiceImpl {
	return NewCheckInService(repo, fakeRepRepo{}, nil, nil, "")
}

func intPtr(n int) *int { return &n }

func TestGetStatusLastMileage(t *testing.T) {
	tests := []struct {
		name    string
		morning int
		evening *int
		want    int
		isEve   bool
	}{
		{"ใช้ไมล์เย็น (เคสที่เซลล์แจ้ง)", 430443, intPtr(430717), 430717, true},
		{"ลืมสรุปเย็น ใช้ไมล์เช้า", 430443, nil, 430443, false},
		{"ไมล์เย็นกรอกผิด ใช้ไมล์เช้า", 429398, intPtr(423495), 429398, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			repo := &fakeCheckInRepo{last: &models.DailyCheckIn{LicensePlate: "ขจ 142 นม.", Mileage: tt.morning, EveningMileage: tt.evening}}
			got, err := newTestService(repo).GetStatus(context.Background(), uuid.New())
			if err != nil {
				t.Fatal(err)
			}
			if got.LastMileage != tt.want || got.LastMileageEvening != tt.isEve {
				t.Errorf("got %d evening=%v, want %d evening=%v", got.LastMileage, got.LastMileageEvening, tt.want, tt.isEve)
			}
		})
	}
}

func TestCheckInMileage(t *testing.T) {
	ctx := context.Background()

	repo := &fakeCheckInRepo{}
	resp, err := newTestService(repo).CheckIn(ctx, uuid.New(), &dto.CheckInRequest{LicensePlate: models.NoVehiclePlate})
	if err != nil {
		t.Fatalf("ไม่ใช้รถต้องเช็คอินได้โดยไม่มีไมล์: %v", err)
	}
	if text := resp.ChatMessages[0]["text"].(string); strings.Contains(text, "ไมล์") {
		t.Errorf("ข้อความไม่ควรมีไมล์: %s", text)
	}

	if _, err := newTestService(&fakeCheckInRepo{}).CheckIn(ctx, uuid.New(), &dto.CheckInRequest{LicensePlate: "ขจ 142 นม."}); err == nil {
		t.Error("ใช้รถแต่ไม่กรอกไมล์ ต้อง error")
	}

	repo = &fakeCheckInRepo{last: &models.DailyCheckIn{LicensePlate: "ขจ 142 นม.", Mileage: 430443, EveningMileage: intPtr(430717)}}
	resp, err = newTestService(repo).CheckIn(ctx, uuid.New(), &dto.CheckInRequest{LicensePlate: "ขจ 142 นม.", Mileage: 430717})
	if err != nil {
		t.Fatal(err)
	}
	if resp.DailyKM != nil {
		t.Errorf("ตอนเช้ายังไม่ควรมีระยะทาง got %d", *resp.DailyKM)
	}
}

func TestEveningSummaryMileage(t *testing.T) {
	ctx := context.Background()

	repo := &fakeCheckInRepo{today: &models.DailyCheckIn{LicensePlate: "ขจ 142 นม.", Mileage: 430717, DailyKM: intPtr(274)}}
	svc := newTestService(repo)
	if _, err := svc.EveningSummary(ctx, uuid.New(), &dto.EveningSummaryRequest{Mileage: 423495}); err == nil {
		t.Error("ไมล์เย็นน้อยกว่าเช้า ต้อง error")
	}
	if repo.today.EveningSummaryAt != nil {
		t.Error("error แล้วต้องไม่บันทึก")
	}
	if _, err := svc.EveningSummary(ctx, uuid.New(), &dto.EveningSummaryRequest{Mileage: 430833}); err != nil {
		t.Fatal(err)
	}
	if *repo.today.EveningMileage != 430833 || *repo.today.DailyKM != 116 {
		t.Errorf("got evening=%d km=%d", *repo.today.EveningMileage, *repo.today.DailyKM)
	}

	// LIFF เวอร์ชันเก่าส่งไมล์ 1 มาในวันที่ไม่ใช้รถ — ต้องไม่เก็บ
	repo = &fakeCheckInRepo{today: &models.DailyCheckIn{LicensePlate: models.NoVehiclePlate, Mileage: 1}}
	if _, err := newTestService(repo).EveningSummary(ctx, uuid.New(), &dto.EveningSummaryRequest{Mileage: 1}); err != nil {
		t.Fatal(err)
	}
	if repo.today.EveningMileage != nil || repo.today.DailyKM != nil {
		t.Error("ไม่ใช้รถต้องไม่มีไมล์เย็นและระยะทาง")
	}
}
