package services

import (
	"context"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type GroupService interface {
	List(ctx context.Context) ([]dto.GroupResponse, error)
	Update(ctx context.Context, id uuid.UUID, req *dto.UpdateGroupRequest) error
	Delete(ctx context.Context, id uuid.UUID) error
	Configure(ctx context.Context, id uuid.UUID, req *dto.ConfigureGroupRequest) error
	// SyncMembers ให้กลุ่มของเซลล์ตรงกับกลุ่ม LINE ที่อยู่จริง (lineUserIDs ว่าง = ทุกคน)
	SyncMembers(ctx context.Context, lineUserIDs []string) (*dto.SyncMembersResult, error)
	Refresh(ctx context.Context) (*dto.RefreshGroupsResponse, error)
}
