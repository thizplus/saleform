package handlers

import (
	"errors"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/services"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type AdminContactHandler struct {
	contactService services.ContactService
}

func NewAdminContactHandler(cs services.ContactService) *AdminContactHandler {
	return &AdminContactHandler{contactService: cs}
}

func (h *AdminContactHandler) ListContacts(c *fiber.Ctx) error {
	ctx := c.UserContext()

	var filter dto.ContactListFilter
	if err := c.QueryParser(&filter); err != nil {
		return utils.BadRequestResponse(c, "Invalid query parameters")
	}

	resp, err := h.contactService.List(ctx, &filter)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list contacts", "error", err)
		return utils.InternalErrorResponse(c, "Failed to list contacts")
	}

	totalPages := int(resp.Total) / resp.Limit
	if int(resp.Total)%resp.Limit > 0 {
		totalPages++
	}
	meta := utils.Meta{
		Total:      resp.Total,
		Page:       resp.Page,
		Limit:      resp.Limit,
		TotalPages: totalPages,
		HasNext:    resp.Page < totalPages,
		HasPrev:    resp.Page > 1,
	}
	return utils.PaginatedSuccessResponse(c, resp.Contacts, meta)
}

// SetHidden ซ่อน/เลิกซ่อนผู้ติดต่อจากหน้าผู้ติดต่อของแอดมิน
func (h *AdminContactHandler) SetHidden(c *fiber.Ctx) error {
	ctx := c.UserContext()

	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid contact ID")
	}
	var req dto.SetContactHiddenRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}
	if err := utils.ValidateStruct(&req); err != nil {
		return utils.ValidationErrorResponse(c, utils.GetValidationErrors(err))
	}

	if err := h.contactService.SetHidden(ctx, id, *req.Hidden); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return utils.BadRequestResponse(c, "ข้อมูลผู้ติดต่อเพิ่งถูกแก้ไข กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง")
		}
		logger.ErrorContext(ctx, "Failed to set contact hidden", "error", err, "contact_id", id)
		return utils.InternalErrorResponse(c, "Failed to update contact")
	}

	logger.InfoContext(ctx, "Contact visibility updated", "contact_id", id, "hidden", *req.Hidden)
	return utils.SuccessResponse(c, fiber.Map{"hidden": *req.Hidden})
}
