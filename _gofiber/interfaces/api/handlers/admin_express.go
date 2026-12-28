package handlers

import (
	"line-sales-api/domain/dto"
	"line-sales-api/domain/services"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

type AdminExpressHandler struct {
	expressService services.ExpressService
}

func NewAdminExpressHandler(es services.ExpressService) *AdminExpressHandler {
	return &AdminExpressHandler{expressService: es}
}

func (h *AdminExpressHandler) List(c *fiber.Ctx) error {
	ctx := c.UserContext()
	items, err := h.expressService.List(ctx)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list express sources", "error", err)
		return utils.InternalErrorResponse(c, "โหลดรายการ Express ไม่สำเร็จ")
	}
	return utils.SuccessResponse(c, items)
}

func (h *AdminExpressHandler) Create(c *fiber.Ctx) error {
	ctx := c.UserContext()
	var req dto.CreateExpressRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}
	if err := h.expressService.Create(ctx, &req); err != nil {
		logger.WarnContext(ctx, "Failed to create express source", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}
	return utils.CreatedResponse(c, fiber.Map{"created": true})
}

func (h *AdminExpressHandler) Update(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}
	var req dto.UpdateExpressRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}
	if err := h.expressService.Update(ctx, id, &req); err != nil {
		logger.WarnContext(ctx, "Failed to update express source", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}
	return utils.SuccessResponse(c, fiber.Map{"updated": true})
}
