package handlers

import (
	"strconv"
	"time"

	"line-sales-api/domain/services"
	"line-sales-api/pkg/logger"
	"line-sales-api/pkg/utils"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

type AdminBillHandler struct {
	billService services.BillService
}

func NewAdminBillHandler(bs services.BillService) *AdminBillHandler {
	return &AdminBillHandler{billService: bs}
}

func (h *AdminBillHandler) Upload(c *fiber.Ctx) error {
	ctx := c.UserContext()

	file, err := c.FormFile("file")
	if err != nil {
		return utils.BadRequestResponse(c, "กรุณาแนบไฟล์ TXT")
	}

	f, err := file.Open()
	if err != nil {
		return utils.BadRequestResponse(c, "ไม่สามารถเปิดไฟล์ได้")
	}
	defer f.Close()

	resp, err := h.billService.Upload(ctx, f, file.Filename)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to upload bill", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminBillHandler) GetByID(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	resp, err := h.billService.GetByID(ctx, id)
	if err != nil {
		return utils.NotFoundResponse(c, "ไม่พบข้อมูล")
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminBillHandler) ListByMonth(c *fiber.Ctx) error {
	ctx := c.UserContext()

	year, _ := strconv.Atoi(c.Query("year"))
	month, _ := strconv.Atoi(c.Query("month"))
	if year == 0 || month == 0 {
		return utils.BadRequestResponse(c, "กรุณาระบุ year และ month")
	}

	resp, err := h.billService.ListByMonth(ctx, year, month)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to list bills", "error", err)
		return utils.InternalErrorResponse(c, "Failed to list bills")
	}

	return utils.SuccessResponse(c, resp)
}

// Preview GET /admin/bill-summary/:id/preview — ข้อความที่จะส่งเข้า LINE (ไม่ส่งจริง)
func (h *AdminBillHandler) Preview(c *fiber.Ctx) error {
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	resp, err := h.billService.PreviewMessage(c.UserContext(), id)
	if err != nil {
		return utils.NotFoundResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, resp)
}

// MonthByRep GET /admin/bill-summary/month-by-rep?to=YYYY-MM-DD — ยอดวันที่ 1 ถึง to แยกเซลล์
func (h *AdminBillHandler) MonthByRep(c *fiber.Ctx) error {
	ctx := c.UserContext()
	to, err := time.Parse("2006-01-02", c.Query("to"))
	if err != nil {
		return utils.BadRequestResponse(c, "กรุณาระบุ to เป็น YYYY-MM-DD")
	}

	resp, err := h.billService.MonthByRep(ctx, to)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to get month by rep", "error", err)
		return utils.InternalErrorResponse(c, "ดึงยอดรวมเดือนไม่สำเร็จ")
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminBillHandler) SendToLINE(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	if err := h.billService.SendToLINE(ctx, id); err != nil {
		logger.ErrorContext(ctx, "Failed to send bill to LINE", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, fiber.Map{"sent": true})
}

func (h *AdminBillHandler) Delete(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	if err := h.billService.Delete(ctx, id); err != nil {
		return utils.InternalErrorResponse(c, "ลบไม่สำเร็จ")
	}

	return utils.SuccessResponse(c, fiber.Map{"deleted": true})
}
