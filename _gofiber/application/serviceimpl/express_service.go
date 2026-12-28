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
	for _, src := range sources {
		item := dto.ExpressResponse{
			ID:            src.ID.String(),
			Name:          src.Name,
			IsActive:      src.IsActive,
			StorePrefix:   src.StorePrefix,
			SpecialPrefix: src.SpecialPrefix,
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
	source := &models.ExpressSource{
		BaseModel:     models.BaseModel{ID: uuid.New()},
		Name:          name,
		IsActive:      true,
		StorePrefix:   "1",
		SpecialPrefix: "3",
	}
	if err := setExpressPrefixes(source, req.StorePrefix, req.SpecialPrefix); err != nil {
		return err
	}
	return s.expressRepo.Create(ctx, source)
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
	if err := setExpressPrefixes(source, req.StorePrefix, req.SpecialPrefix); err != nil {
		return err
	}
	return s.expressRepo.Update(ctx, source)
}

// resolveExpress หา Express จาก id — ว่างได้เฉพาะเมื่อเปิดใช้งานอยู่ชุดเดียว
func resolveExpress(ctx context.Context, repo repositories.ExpressSourceRepository, rawID string) (*models.ExpressSource, error) {
	if rawID != "" {
		id, err := uuid.Parse(rawID)
		if err != nil {
			return nil, errors.New("Express ไม่ถูกต้อง")
		}
		source, err := repo.GetByID(ctx, id)
		if err != nil {
			return nil, errors.New("ไม่พบ Express นี้")
		}
		return source, nil
	}
	sources, err := repo.List(ctx)
	if err != nil {
		return nil, err
	}
	var active []models.ExpressSource
	for _, src := range sources {
		if src.IsActive {
			active = append(active, src)
		}
	}
	if len(active) != 1 {
		return nil, errors.New("กรุณาเลือก Express")
	}
	return &active[0], nil
}

// setExpressPrefixes ตั้งเลขขึ้นต้นรหัสของหน้าร้านและกรณีพิเศษ (nil = คงค่าเดิม)
func setExpressPrefixes(source *models.ExpressSource, store, special *string) error {
	for _, p := range []struct {
		target *string
		value  *string
	}{{&source.StorePrefix, store}, {&source.SpecialPrefix, special}} {
		if p.value == nil {
			continue
		}
		v := strings.TrimSpace(*p.value)
		if len(v) > 3 || strings.Trim(v, "0123456789") != "" {
			return errors.New("เลขขึ้นต้นรหัสต้องเป็นตัวเลขไม่เกิน 3 หลัก")
		}
		*p.target = v
	}
	if source.StorePrefix != "" && source.StorePrefix == source.SpecialPrefix {
		return errors.New("เลขขึ้นต้นของหน้าร้านกับกรณีพิเศษต้องไม่ซ้ำกัน")
	}
	return nil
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
