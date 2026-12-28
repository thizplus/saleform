package serviceimpl

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
)

const refreshGroupsTimeout = 25 * time.Second

type groupServiceImpl struct {
	groupRepo     repositories.LineGroupRepository
	repRepo       repositories.SalesRepRepository
	configRepo    repositories.AppConfigRepository
	expressRepo   repositories.ExpressSourceRepository
	txManager     ports.TxManager
	lineMessenger ports.LineMessenger
}

func NewGroupService(
	groupRepo repositories.LineGroupRepository,
	repRepo repositories.SalesRepRepository,
	configRepo repositories.AppConfigRepository,
	expressRepo repositories.ExpressSourceRepository,
	txManager ports.TxManager,
	lineMessenger ports.LineMessenger,
) *groupServiceImpl {
	return &groupServiceImpl{
		groupRepo:     groupRepo,
		repRepo:       repRepo,
		configRepo:    configRepo,
		expressRepo:   expressRepo,
		txManager:     txManager,
		lineMessenger: lineMessenger,
	}
}

func (s *groupServiceImpl) List(ctx context.Context) ([]dto.GroupResponse, error) {
	groups, err := s.groupRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	repCounts, err := s.repCountByGroup(ctx)
	if err != nil {
		return nil, err
	}
	receiving := s.summaryGroupIDs(ctx)

	result := make([]dto.GroupResponse, 0, len(groups))
	for _, g := range groups {
		var expressID *string
		if g.ExpressSourceID != nil {
			id := g.ExpressSourceID.String()
			expressID = &id
		}
		result = append(result, dto.GroupResponse{
			ID:              g.ID.String(),
			GroupID:         g.GroupID,
			GroupName:       g.GroupName,
			IsSalesGroup:    g.IsSalesGroup,
			ExpressSourceID: expressID,
			MemberCount:     g.MemberCount,
			RepCount:        repCounts[g.ID],
			ReceivesSummary: receiving[g.GroupID],
			LeftAt:          g.LeftAt,
			CreatedAt:       g.CreatedAt,
		})
	}
	return result, nil
}

func (s *groupServiceImpl) Delete(ctx context.Context, id uuid.UUID) error {
	group, err := s.groupRepo.GetByID(ctx, id)
	if err != nil {
		return errors.New("ไม่พบกลุ่มนี้")
	}
	if s.summaryGroupIDs(ctx)[group.GroupID] {
		return errors.New("กลุ่มนี้ยังรับสรุปอยู่ — เอาติ๊กออกในหน้าสรุปประจำวันก่อน")
	}
	repCounts, err := s.repCountByGroup(ctx)
	if err != nil {
		return err
	}
	if repCounts[id] > 0 {
		return errors.New("กลุ่มนี้ยังมีเซลล์อยู่ — ย้ายเซลล์ออกก่อน")
	}
	return s.groupRepo.Delete(ctx, id)
}

func (s *groupServiceImpl) Update(ctx context.Context, id uuid.UUID, req *dto.UpdateGroupRequest) error {
	group, err := s.groupRepo.GetByID(ctx, id)
	if err != nil {
		return errors.New("ไม่พบกลุ่มนี้")
	}

	if req.IsSalesGroup != nil {
		group.IsSalesGroup = *req.IsSalesGroup
	}

	return s.groupRepo.Update(ctx, group)
}

// Configure ตั้ง Express และรายชื่อเซลล์ของกลุ่มพร้อมกัน
func (s *groupServiceImpl) Configure(ctx context.Context, id uuid.UUID, req *dto.ConfigureGroupRequest) error {
	group, err := s.groupRepo.GetByID(ctx, id)
	if err != nil {
		return errors.New("ไม่พบกลุ่มนี้")
	}
	expressID, err := uuid.Parse(req.ExpressSourceID)
	if err != nil {
		return errors.New("กรุณาเลือก Express")
	}
	if _, err := s.expressRepo.GetByID(ctx, expressID); err != nil {
		return errors.New("ไม่พบ Express นี้")
	}
	repIDs := make([]uuid.UUID, 0, len(req.RepIDs))
	for _, raw := range req.RepIDs {
		repID, err := uuid.Parse(raw)
		if err != nil {
			return errors.New("รหัสเซลล์ไม่ถูกต้อง")
		}
		repIDs = append(repIDs, repID)
	}

	group.ExpressSourceID = &expressID
	return s.txManager.WithTx(ctx, func(txCtx context.Context) error {
		if err := s.groupRepo.Update(txCtx, group); err != nil {
			return err
		}
		return s.repRepo.SetLineGroupMembers(txCtx, id, repIDs)
	})
}

// Refresh ดึงชื่อกลุ่มและจำนวนสมาชิกล่าสุดจาก LINE และเช็คว่าบอทยังอยู่ในกลุ่มไหม
func (s *groupServiceImpl) Refresh(ctx context.Context) (*dto.RefreshGroupsResponse, error) {
	if s.lineMessenger == nil {
		return nil, errors.New("ยังไม่ได้ตั้งค่า LINE")
	}
	ctx, cancel := context.WithTimeout(ctx, refreshGroupsTimeout)
	defer cancel()

	groups, err := s.groupRepo.List(ctx)
	if err != nil {
		return nil, err
	}

	result := &dto.RefreshGroupsResponse{}
	for i := range groups {
		g := &groups[i]
		if err := refreshLineGroup(ctx, s.lineMessenger, g); err != nil {
			logger.WarnContext(ctx, "Failed to refresh line group", "group_id", g.GroupID, "error", err)
			result.Failed++
			continue
		}
		if err := s.groupRepo.Update(ctx, g); err != nil {
			return nil, err
		}
		if g.LeftAt != nil {
			result.Left++
		} else {
			result.Updated++
		}
	}
	return result, nil
}

// refreshLineGroup เติมข้อมูลล่าสุดจาก LINE ลงใน group (ยังไม่บันทึก)
func refreshLineGroup(ctx context.Context, messenger ports.LineMessenger, group *models.LineGroup) error {
	summary, err := messenger.GetGroupSummary(ctx, group.GroupID)
	if errors.Is(err, ports.ErrLineGroupNotFound) {
		if group.LeftAt == nil {
			now := time.Now()
			group.LeftAt = &now
		}
		return nil
	}
	if err != nil {
		return err
	}
	group.GroupName = summary.GroupName
	group.LeftAt = nil
	// จำนวนสมาชิกเป็นข้อมูลเสริม — ดึงไม่ได้ก็ใช้ค่าเดิม
	if count, err := messenger.GetGroupMemberCount(ctx, group.GroupID); err == nil {
		group.MemberCount = count
	}
	return nil
}

func (s *groupServiceImpl) repCountByGroup(ctx context.Context) (map[uuid.UUID]int, error) {
	reps, err := s.repRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	counts := make(map[uuid.UUID]int)
	for _, r := range reps {
		if r.LineGroupID != nil {
			counts[*r.LineGroupID]++
		}
	}
	return counts, nil
}

// summaryGroupIDs LINE group ID ที่ถูกเลือกให้รับสรุปอยู่
func (s *groupServiceImpl) summaryGroupIDs(ctx context.Context) map[string]bool {
	ids := make(map[string]bool)
	cfg, err := s.configRepo.Get(ctx, "daily_summary_config")
	if err != nil || cfg == nil {
		return ids
	}
	var config DailySummaryConfig
	if err := json.Unmarshal([]byte(cfg.Value), &config); err != nil {
		return ids
	}
	for _, id := range config.ResolvedGroupIDs() {
		ids[id] = true
	}
	return ids
}
