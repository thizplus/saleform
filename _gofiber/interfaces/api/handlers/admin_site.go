package handlers

import (
	"line-sales-api/domain/dto"
	"line-sales-api/domain/services"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
)

type AdminSiteHandler struct {
	siteService services.SiteService
}

func NewAdminSiteHandler(ss services.SiteService) *AdminSiteHandler {
	return &AdminSiteHandler{siteService: ss}
}

func (h *AdminSiteHandler) ListSites(c *fiber.Ctx) error {
	ctx := c.UserContext()

	var filter dto.SiteListFilter
	if err := c.QueryParser(&filter); err != nil {
		return utils.BadRequestResponse(c, "Invalid query parameters")
	}

	resp, err := h.siteService.List(ctx, nil, &filter)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list sites", "error", err)
		return utils.InternalErrorResponse(c, "Failed to list sites")
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminSiteHandler) GetSite(c *fiber.Ctx) error {
	ctx := c.UserContext()
	code := c.Params("code")

	resp, err := h.siteService.GetByCode(ctx, code, nil)
	if err != nil {
		return utils.NotFoundResponse(c, "Site not found")
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminSiteHandler) UpdateSite(c *fiber.Ctx) error {
	ctx := c.UserContext()
	code := c.Params("code")

	var req dto.UpdateSiteRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}

	if err := h.siteService.Update(ctx, code, &req); err != nil {
		logger.ErrorContext(ctx, "Failed to update site", "error", err, "code", code)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, fiber.Map{"updated": true})
}

func (h *AdminSiteHandler) AddNote(c *fiber.Ctx) error {
	ctx := c.UserContext()
	code := c.Params("code")

	var req dto.AdminAddNoteRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}
	if err := utils.ValidateStruct(&req); err != nil {
		return utils.ValidationErrorResponse(c, utils.GetValidationErrors(err))
	}

	if err := h.siteService.AdminAddNote(ctx, code, &req); err != nil {
		logger.ErrorContext(ctx, "Failed to add admin note", "error", err, "code", code)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.CreatedResponse(c, fiber.Map{"created": true})
}

func (h *AdminSiteHandler) BulkAssign(c *fiber.Ctx) error {
	ctx := c.UserContext()

	var req dto.BulkAssignRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}
	if err := utils.ValidateStruct(&req); err != nil {
		return utils.ValidationErrorResponse(c, utils.GetValidationErrors(err))
	}

	count, err := h.siteService.BulkAssign(ctx, &req)
	if err != nil {
		logger.ErrorContext(ctx, "Bulk assign failed", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, fiber.Map{"assigned": count})
}

func (h *AdminSiteHandler) UpdateReport(c *fiber.Ctx) error {
	ctx := c.UserContext()
	reportID := c.Params("reportId")

	var req dto.AdminUpdateReportRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}

	if err := h.siteService.AdminUpdateReport(ctx, reportID, &req); err != nil {
		logger.ErrorContext(ctx, "Failed to update report", "error", err, "report_id", reportID)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, fiber.Map{"updated": true})
}
