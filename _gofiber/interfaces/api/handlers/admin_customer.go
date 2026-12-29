package handlers

import (
	"line-sales-api/domain/dto"
	"line-sales-api/domain/services"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

type AdminCustomerHandler struct {
	customerService services.CustomerService
}

func NewAdminCustomerHandler(cs services.CustomerService) *AdminCustomerHandler {
	return &AdminCustomerHandler{customerService: cs}
}

// PlanImport POST /admin/customers/import/plan — ตรวจไฟล์ก่อนนำเข้า
func (h *AdminCustomerHandler) PlanImport(c *fiber.Ctx) error {
	ctx := c.UserContext()

	file, err := c.FormFile("file")
	if err != nil {
		return utils.BadRequestResponse(c, "กรุณาแนบไฟล์ XLSX")
	}

	f, err := file.Open()
	if err != nil {
		return utils.BadRequestResponse(c, "ไม่สามารถเปิดไฟล์ได้")
	}
	defer f.Close()

	plan, err := h.customerService.PlanImport(ctx, f, c.FormValue("expressSourceId"))
	if err != nil {
		logger.ErrorContext(ctx, "Failed to plan customer import", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, plan)
}

func (h *AdminCustomerHandler) ImportXLSX(c *fiber.Ctx) error {
	ctx := c.UserContext()

	file, err := c.FormFile("file")
	if err != nil {
		return utils.BadRequestResponse(c, "กรุณาแนบไฟล์ XLSX")
	}

	f, err := file.Open()
	if err != nil {
		return utils.BadRequestResponse(c, "ไม่สามารถเปิดไฟล์ได้")
	}
	defer f.Close()

	resp, err := h.customerService.ImportXLSX(ctx, f, c.FormValue("expressSourceId"))
	if err != nil {
		logger.ErrorContext(ctx, "Failed to import customers", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminCustomerHandler) ListCustomers(c *fiber.Ctx) error {
	ctx := c.UserContext()

	var filter dto.CustomerListFilter
	if err := c.QueryParser(&filter); err != nil {
		return utils.BadRequestResponse(c, "Invalid query parameters")
	}

	resp, err := h.customerService.List(ctx, &filter)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list customers", "error", err)
		return utils.InternalErrorResponse(c, "Failed to list customers")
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
	return utils.PaginatedSuccessResponse(c, resp.Customers, meta)
}

func (h *AdminCustomerHandler) UpdateCustomer(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	var req dto.UpdateCustomerRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.BadRequestResponse(c, "Invalid request body")
	}

	if err := h.customerService.Update(ctx, id, &req); err != nil {
		logger.ErrorContext(ctx, "Failed to update customer", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, fiber.Map{"updated": true})
}

func (h *AdminCustomerHandler) GetStats(c *fiber.Ctx) error {
	ctx := c.UserContext()
	count, err := h.customerService.Count(ctx, c.Query("expressSourceId"))
	if err != nil {
		return utils.InternalErrorResponse(c, "Failed to count")
	}
	return utils.SuccessResponse(c, fiber.Map{"total": count})
}

// RepCodes GET /admin/customers/rep-codes — รหัสพนักงานที่มีลูกค้า ใช้เป็นตัวกรอง
func (h *AdminCustomerHandler) RepCodes(c *fiber.Ctx) error {
	ctx := c.UserContext()
	codes, err := h.customerService.RepCodes(ctx, c.Query("expressSourceId"))
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list customer rep codes", "error", err)
		return utils.InternalErrorResponse(c, "Failed to list rep codes")
	}
	return utils.SuccessResponse(c, codes)
}
