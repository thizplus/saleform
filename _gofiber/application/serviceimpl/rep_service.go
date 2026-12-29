package serviceimpl

import (
	"context"
	"errors"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

type repServiceImpl struct {
	repRepo   repositories.SalesRepRepository
	groupRepo repositories.LineGroupRepository
	siteRepo  repositories.SiteRepository
	txManager ports.TxManager
}

func NewRepService(
	repRepo repositories.SalesRepRepository,
	groupRepo repositories.LineGroupRepository,
	siteRepo repositories.SiteRepository,
	txManager ports.TxManager,
) *repServiceImpl {
	return &repServiceImpl{repRepo: repRepo, groupRepo: groupRepo, siteRepo: siteRepo, txManager: txManager}
}

func (s *repServiceImpl) List(ctx context.Context) ([]dto.RepResponse, error) {
	reps, err := s.repRepo.List(ctx)
	if err != nil {
		return nil, err
	}

	result := make([]dto.RepResponse, 0, len(reps))
	for _, r := range reps {
		role := r.Role
		if role == "" {
			role = "sales"
		}
		var lineGroupID *string
		if r.LineGroupID != nil {
			id := r.LineGroupID.String()
			lineGroupID = &id
		}
		result = append(result, dto.RepResponse{
			ID:           r.ID.String(),
			LineUserID:   r.LineUserID,
			DisplayName:  r.DisplayName,
			PictureURL:   r.PictureURL,
			Nickname:     r.Nickname,
			EmployeeCode: r.EmployeeCode,
			Area:         r.Area,
			Role:         role,
			Status:       r.Status,
			IsAdmin:      r.IsAdmin,
			LineGroupID:  lineGroupID,
			LineGroupStatus: r.LineGroupStatus,
			CreatedAt:    r.CreatedAt,
		})
	}
	return result, nil
}

func (s *repServiceImpl) Update(ctx context.Context, id uuid.UUID, req *dto.UpdateRepRequest) error {
	rep, err := s.repRepo.GetByID(ctx, id)
	if err != nil {
		return errors.New("rep not found")
	}

	if req.Nickname != nil {
		rep.Nickname = *req.Nickname
	}
	if req.EmployeeCode != nil {
		rep.EmployeeCode = *req.EmployeeCode
	}
	if req.Area != nil {
		rep.Area = *req.Area
	}
	if req.Role != nil {
		rep.Role = *req.Role
	}
	if req.Status != nil {
		rep.Status = *req.Status
	}
	if req.IsAdmin != nil {
		rep.IsAdmin = *req.IsAdmin
	}

	if req.LineGroupID != nil {
		if *req.LineGroupID == "" {
			rep.LineGroupID = nil
		} else {
			groupID, err := uuid.Parse(*req.LineGroupID)
			if err != nil {
				return errors.New("กลุ่มไม่ถูกต้อง")
			}
			if _, err := s.groupRepo.GetByID(ctx, groupID); err != nil {
				return errors.New("ไม่พบกลุ่มนี้")
			}
			rep.LineGroupID = &groupID
		}
	}

	if req.LineGroupID == nil {
		return s.repRepo.Update(ctx, rep)
	}
	return s.txManager.WithTx(ctx, func(txCtx context.Context) error {
		if err := s.repRepo.Update(txCtx, rep); err != nil {
			return err
		}
		return s.siteRepo.MoveToOwnerGroup(txCtx, []uuid.UUID{rep.ID})
	})
}
