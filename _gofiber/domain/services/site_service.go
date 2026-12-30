package services

import (
	"context"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type SiteService interface {
	Create(ctx context.Context, repID uuid.UUID, req *dto.CreateSiteRequest) (*dto.CreateSiteResponse, error)
	GetByCode(ctx context.Context, code string, viewerRepID *uuid.UUID) (*dto.SiteDetailResponse, error)
	List(ctx context.Context, repID *uuid.UUID, filter *dto.SiteListFilter) (*dto.SiteListResponse, error)
	CheckDuplicate(ctx context.Context, phone string, lat, lng *float64, customerName string, callerRepID *uuid.UUID) (*dto.DuplicateCheckResponse, error)
	AddFollowUp(ctx context.Context, repID uuid.UUID, code string, req *dto.CreateFollowUpRequest) (*dto.CreateFollowUpResponse, error)
	GetMyStats(ctx context.Context, repID uuid.UUID, period string) (*dto.MyStatsResponse, error)
	// LIFF — แก้ไขข้อมูลงาน (ไม่สร้าง report)
	LIFFUpdate(ctx context.Context, repID uuid.UUID, code string, req *dto.LIFFUpdateSiteRequest) error
	// Admin ใช้ LIFF — ไม่เช็ค ownership
	AdminLIFFUpdate(ctx context.Context, code string, req *dto.LIFFUpdateSiteRequest) error
	AdminFollowUp(ctx context.Context, adminRepID uuid.UUID, code string, req *dto.CreateFollowUpRequest) (*dto.CreateFollowUpResponse, error)
	// Admin Dashboard
	Update(ctx context.Context, code string, req *dto.UpdateSiteRequest) error
	AdminAddNote(ctx context.Context, code string, req *dto.AdminAddNoteRequest) error
	AdminUpdateReport(ctx context.Context, reportID string, req *dto.AdminUpdateReportRequest) error
	BulkAssign(ctx context.Context, req *dto.BulkAssignRequest) (int, error)
}
