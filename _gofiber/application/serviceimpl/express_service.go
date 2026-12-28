package serviceimpl

import (
	"context"
	"errors"
	"strings"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

type expressServiceImpl struct {
	expressRepo repositories.ExpressSourceRepository
}

func NewExpressService(expressRepo repositories.ExpressSourceRepository) *expressServiceImpl {
	return &expressServiceImpl{expressRepo: expressRepo}
}

func (s *expressServiceImpl) List(ctx context.Context) ([]dto.ExpressResponse, error) {
	sources, err := s.expressRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	stats, err := s.expressRepo.BillStats(ctx)
	if err != nil {
		return nil, err
	}
	statByID := make(map[uuid.UUID]repositories.ExpressBillStat, len(stats))
	for _, st := range stats {
		statByID[st.ExpressSourceID] = st
	}

	result := make([]dto.ExpressResponse, 0, len(sources))
	hasDefault := false
	for _, src := range sources {
		item := dto.ExpressResponse{ID: src.ID.String(), Name: src.Name, IsActive: src.IsActive}
		// ลำดับเดียวกับ GetDefault: ชุดแรกที่เปิดใช้งาน
		if src.IsActive && !hasDefault {
			item.IsDefault = true
			hasDefault = true
		}
		if st, ok := statByID[src.ID]; ok {
			item.BillCount = st.BillCount
			item.LastBillDate = st.LastBillDate.Format("2006-01-02")
		}
		result = append(result, item)
	}
	return result, nil
}

func (s *expressServiceImpl) Create(ctx context.Context, req *dto.CreateExpressRequest) error {
	sources, err := s.expressRepo.List(ctx)
	if err != nil {
		return err
	}
	name, err := validExpressName(sources, uuid.Nil, req.Name)
	if err != nil {
		return err
	}
	return s.expressRepo.Create(ctx, &models.ExpressSource{
		BaseModel: models.BaseModel{ID: uuid.New()},
		Name:      name,
		IsActive:  true,
	})
}

func (s *expressServiceImpl) Update(ctx context.Context, id uuid.UUID, req *dto.UpdateExpressRequest) error {
	source, err := s.expressRepo.GetByID(ctx, id)
	if err != nil {
		return errors.New("ไม่พบ Express นี้")
	}
	sources, err := s.expressRepo.List(ctx)
	if err != nil {
		return err
	}

	if req.Name != nil {
		name, err := validExpressName(sources, id, *req.Name)
		if err != nil {
			return err
		}
		source.Name = name
	}
	if req.IsActive != nil {
		if !*req.IsActive && !hasOtherActiveExpress(sources, id) {
			return errors.New("ต้องมี Express ที่เปิดใช้งานอย่างน้อย 1 ชุด")
		}
		source.IsActive = *req.IsActive
	}
	return s.expressRepo.Update(ctx, source)
}

// validExpressName ตัดช่องว่างและเช็คว่าชื่อไม่ว่าง ไม่ซ้ำกับชุดอื่น
func validExpressName(sources []models.ExpressSource, selfID uuid.UUID, raw string) (string, error) {
	name := strings.TrimSpace(raw)
	if name == "" {
		return "", errors.New("กรุณาใส่ชื่อ Express")
	}
	for _, src := range sources {
		if src.ID != selfID && strings.EqualFold(src.Name, name) {
			return "", errors.New("มี Express ชื่อนี้แล้ว")
		}
	}
	return name, nil
}

func hasOtherActiveExpress(sources []models.ExpressSource, id uuid.UUID) bool {
	for _, src := range sources {
		if src.ID != id && src.IsActive {
			return true
		}
	}
	return false
}
