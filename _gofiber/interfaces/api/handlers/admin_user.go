package handlers

import (
	"regexp"
	"strings"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

var emailRegex = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)

type AdminUserHandler struct {
	userRepo    repositories.AdminUserRepository
	salesRepRepo repositories.SalesRepRepository
}

func NewAdminUserHandler(repo repositories.AdminUserRepository, salesRepRepo repositories.SalesRepRepository) *AdminUserHandler {
	return &AdminUserHandler{userRepo: repo, salesRepRepo: salesRepRepo}
}

func (h *AdminUserHandler) ListUsers(c *fiber.Ctx) error {
	ctx := c.UserContext()
	users, err := h.userRepo.List(ctx)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list users", "error", err)
		return utils.InternalErrorResponse(c, "Failed to list users")
	}

	resp := make([]dto.AdminUserResponse, len(users))
	for i, u := range users {
		resp[i] = dto.AdminUserResponse{
			ID:          u.ID.String(),
			Email:       u.Email,
			DisplayName: u.DisplayName,
			Role:        u.Role,
			IsActive:    u.IsActive,
			LineUserID:  u.LineUserID,
			LineName:    u.LineName,
			LinePicture: u.LinePicture,
			CreatedAt:   u.CreatedAt,
		}
	}
	return utils.SuccessResponse(c, resp)
}

func (h *AdminUserHandler) CreateUser(c *fiber.Ctx) error {
	ctx := c.UserContext()
	var req dto.CreateAdminUserRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}

	// Validate & normalize email
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if !emailRegex.MatchString(req.Email) {
		return utils.BadRequestResponse(c, "อีเมลไม่ถูกต้อง — ใช้ภาษาอังกฤษ ห้ามเว้นวรรค ห้ามอักขระพิเศษ")
	}
	if len(req.Password) < 6 {
		return utils.BadRequestResponse(c, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร")
	}
	if strings.TrimSpace(req.DisplayName) == "" {
		return utils.BadRequestResponse(c, "กรุณากรอกชื่อ")
	}

	// Check duplicate email
	if existing, _ := h.userRepo.GetByEmail(ctx, req.Email); existing != nil {
		return utils.BadRequestResponse(c, "อีเมลนี้ถูกใช้แล้ว")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return utils.InternalErrorResponse(c, "Failed to hash password")
	}

	user := &models.AdminUser{
		BaseModel:    models.BaseModel{ID: uuid.New()},
		Email:        req.Email,
		PasswordHash: string(hash),
		DisplayName:  req.DisplayName,
		Role:         req.Role,
		IsActive:     true,
	}

	if err := h.userRepo.Create(ctx, user); err != nil {
		logger.ErrorContext(ctx, "Failed to create user", "error", err)
		return utils.InternalErrorResponse(c, "Failed to create user")
	}

	logger.InfoContext(ctx, "Admin user created", "email", req.Email)
	return utils.CreatedResponse(c, dto.AdminUserResponse{
		ID:          user.ID.String(),
		Email:       user.Email,
		DisplayName: user.DisplayName,
		Role:        user.Role,
		IsActive:    user.IsActive,
		CreatedAt:   user.CreatedAt,
	})
}

func (h *AdminUserHandler) UpdateUser(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	user, err := h.userRepo.GetByID(ctx, id)
	if err != nil {
		return utils.NotFoundResponse(c, "User not found")
	}

	var req dto.UpdateAdminUserRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}

	if req.DisplayName != nil {
		user.DisplayName = *req.DisplayName
	}
	if req.Role != nil {
		user.Role = *req.Role
	}
	if req.IsActive != nil {
		user.IsActive = *req.IsActive
	}
	if req.Password != nil && *req.Password != "" {
		hash, err := bcrypt.GenerateFromPassword([]byte(*req.Password), bcrypt.DefaultCost)
		if err != nil {
			return utils.InternalErrorResponse(c, "Failed to hash password")
		}
		user.PasswordHash = string(hash)
	}
	// ผูก LINE account
	if req.LineUserID != nil {
		if *req.LineUserID == "" {
			// ยกเลิกผูก
			user.LineUserID = ""
			user.LineName = ""
			user.LinePicture = ""
		} else {
			// ผูกใหม่ — เก็บชื่อ LINE แล้วลบ SalesRep ที่ตรงกัน (ถ้ามี)
			user.LineUserID = *req.LineUserID
			if rep, _ := h.salesRepRepo.GetByLineUserID(ctx, *req.LineUserID); rep != nil {
				user.LineName = rep.DisplayName
				user.LinePicture = rep.PictureURL
				_ = h.salesRepRepo.Delete(ctx, rep.ID)
				logger.InfoContext(ctx, "Deleted SalesRep linked to admin", "rep_id", rep.ID, "admin_id", id)
			}
		}
	}

	if err := h.userRepo.Update(ctx, user); err != nil {
		logger.ErrorContext(ctx, "Failed to update user", "error", err)
		return utils.InternalErrorResponse(c, "Failed to update user")
	}

	return utils.SuccessResponse(c, fiber.Map{"updated": true})
}

// ListPendingLineUsers — รายการ LINE users ที่ยังไม่ผูกกับ admin (สำหรับ dropdown)
func (h *AdminUserHandler) ListPendingLineUsers(c *fiber.Ctx) error {
	ctx := c.UserContext()

	reps, err := h.salesRepRepo.List(ctx)
	if err != nil {
		return utils.InternalErrorResponse(c, "Failed to list reps")
	}

	// filter เฉพาะ pending (ยังไม่อนุมัติ)
	result := make([]dto.PendingLineUser, 0)
	for _, r := range reps {
		if r.Status != "pending" {
			continue
		}
		result = append(result, dto.PendingLineUser{
			ID:          r.ID.String(),
			LineUserID:  r.LineUserID,
			DisplayName: r.DisplayName,
			PictureURL:  r.PictureURL,
		})
	}

	return utils.SuccessResponse(c, result)
}
