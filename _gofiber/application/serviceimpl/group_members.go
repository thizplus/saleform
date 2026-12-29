package serviceimpl

import (
	"context"
	"errors"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
)

// SyncMembers ให้กลุ่มของเซลล์ตรงกับกลุ่ม LINE ที่อยู่จริง (lineUserIDs ว่าง = ทุกคน)
func (s *groupServiceImpl) SyncMembers(ctx context.Context, lineUserIDs []string) (*dto.SyncMembersResult, error) {
	result := &dto.SyncMembersResult{Moved: []dto.MovedRep{}}
	if s.lineMessenger == nil {
		return result, nil
	}
	reps, err := s.repRepo.ListActive(ctx)
	if err != nil {
		return nil, err
	}
	groups, err := s.groupRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	groups = usableGroups(groups)
	if len(groups) == 0 {
		return result, nil
	}
	groupNames := make(map[uuid.UUID]string, len(groups))
	for _, g := range groups {
		groupNames[g.ID] = g.GroupName
	}
	only := make(map[string]bool, len(lineUserIDs))
	for _, id := range lineUserIDs {
		only[id] = true
	}

	for i := range reps {
		rep := &reps[i]
		if rep.IsAdminUser() || rep.LineUserID == "" || (len(only) > 0 && !only[rep.LineUserID]) {
			continue
		}
		memberOf, err := s.groupsOfMember(ctx, rep.LineUserID, groups)
		if err != nil {
			// เช็คได้ไม่ครบทุกกลุ่ม ไม่เดา — คงกลุ่มเดิมไว้
			logger.WarnContext(ctx, "Failed to check group membership", "rep_id", rep.ID, "error", err)
			result.Failed++
			continue
		}
		groupID, status := resolveMembership(rep.LineGroupID, memberOf)
		moved := groupID != nil && (rep.LineGroupID == nil || *rep.LineGroupID != *groupID)
		if !moved && status == rep.LineGroupStatus {
			continue
		}
		if err := s.saveMembership(ctx, rep.ID, groupID, status); err != nil {
			return nil, err
		}
		if moved {
			result.Moved = append(result.Moved, dto.MovedRep{Name: repDisplayName(rep), GroupName: groupNames[*groupID]})
			logger.InfoContext(ctx, "Rep moved to LINE group", "rep_id", rep.ID, "from", rep.LineGroupID, "to", groupID)
		}
	}
	return result, nil
}

// usableGroups กลุ่มที่ใช้งานจริง: บอทยังอยู่และเลือก Express แล้ว — กลุ่มอื่นที่เชิญบอทไว้ไม่นับ
func usableGroups(groups []models.LineGroup) []models.LineGroup {
	usable := make([]models.LineGroup, 0, len(groups))
	for _, g := range groups {
		if g.LeftAt == nil && g.ExpressSourceID != nil {
			usable = append(usable, g)
		}
	}
	return usable
}

func (s *groupServiceImpl) groupsOfMember(ctx context.Context, lineUserID string, groups []models.LineGroup) ([]uuid.UUID, error) {
	var memberOf []uuid.UUID
	for _, g := range groups {
		_, err := s.lineMessenger.GetGroupMemberProfile(ctx, g.GroupID, lineUserID)
		if errors.Is(err, ports.ErrLineMemberNotFound) {
			continue
		}
		if err != nil {
			return nil, err
		}
		memberOf = append(memberOf, g.ID)
	}
	return memberOf, nil
}

// resolveMembership อยู่กลุ่มเดียว = ใช้กลุ่มนั้น นอกนั้นคงกลุ่มเดิมและจำไว้เตือนแอดมิน
func resolveMembership(current *uuid.UUID, memberOf []uuid.UUID) (*uuid.UUID, string) {
	switch len(memberOf) {
	case 0:
		return current, models.LineGroupStatusNone
	case 1:
		return &memberOf[0], ""
	default:
		return current, models.LineGroupStatusMultiple
	}
}

// saveMembership ใบงานเป็นของเซลล์ จึงย้ายตามไปกลุ่มเดียวกันเสมอ
func (s *groupServiceImpl) saveMembership(ctx context.Context, repID uuid.UUID, groupID *uuid.UUID, status string) error {
	return s.txManager.WithTx(ctx, func(txCtx context.Context) error {
		if err := s.repRepo.UpdateLineGroup(txCtx, repID, groupID, status); err != nil {
			return err
		}
		return s.siteRepo.MoveToOwnerGroup(txCtx, []uuid.UUID{repID})
	})
}
