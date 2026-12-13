package handlers

import (
	"line-sales-api/domain/dto"
	"line-sales-api/domain/services"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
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
