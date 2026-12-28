package handlers

import (
	"context"
	"encoding/json"
	"io"
	"strconv"
	"time"

	"line-sales-api/domain/dto"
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

// PlanUpload POST /admin/bill-summary/upload/plan — อ่านไฟล์ให้ตรวจก่อน ยังไม่บันทึก
func (h *AdminBillHandler) PlanUpload(c *fiber.Ctx) error {
	return h.withUploadedFile(c, func(ctx context.Context, f io.Reader, name string, req *dto.BillUploadRequest) (any, error) {
		return h.billService.PlanUpload(ctx, f, name, req)
	})
}

// Upload POST /admin/bill-summary/upload
func (h *AdminBillHandler) Upload(c *fiber.Ctx) error {
	return h.withUploadedFile(c, func(ctx context.Context, f io.Reader, name string, req *dto.BillUploadRequest) (any, error) {
		return h.billService.Upload(ctx, f, name, req)
	})
}

func (h *AdminBillHandler) withUploadedFile(c *fiber.Ctx, handle func(context.Context, io.Reader, string, *dto.BillUploadRequest) (any, error)) error {
	ctx := c.UserContext()

	file, err := c.FormFile("file")
	if err != nil {
		return utils.BadRequestResponse(c, "กรุณาแนบไฟล์ TXT")
	}
	req := dto.BillUploadRequest{ExpressSourceID: c.FormValue("expressSourceId")}
	if err := parseJSONField(c, "assignments", &req.Assignments); err != nil {
		return utils.BadRequestResponse(c, "ข้อมูลกลุ่มไม่ถูกต้อง")
	}
	if err := parseJSONField(c, "skipNotifyGroupIds", &req.SkipNotifyGroupIDs); err != nil {
		return utils.BadRequestResponse(c, "ข้อมูลกลุ่มไม่ถูกต้อง")
	}

	f, err := file.Open()
	if err != nil {
		return utils.BadRequestResponse(c, "ไม่สามารถเปิดไฟล์ได้")
	}
	defer f.Close()

	resp, err := handle(ctx, f, file.Filename, &req)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to process bill file", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}
	return utils.SuccessResponse(c, resp)
}

func parseJSONField(c *fiber.Ctx, name string, target any) error {
	raw := c.FormValue(name)
	if raw == "" {
		return nil
	}
	return json.Unmarshal([]byte(raw), target)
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

	resp, err := h.billService.PreviewMessage(c.UserContext(), id, groupIDParam(c))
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

	resp, err := h.billService.MonthByRep(ctx, to, c.Query("expressSourceId"), groupIDParam(c))
	if err != nil {
		logger.ErrorContext(ctx, "Failed to get month by rep", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, resp)
}

func (h *AdminBillHandler) SendToLINE(c *fiber.Ctx) error {
	ctx := c.UserContext()
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return utils.BadRequestResponse(c, "Invalid ID")
	}

	// ?groupId= ส่งกลุ่มเดียว ไม่ระบุ = ทุกกลุ่มที่เปิดแจ้งเตือน
	raw := c.Query("groupId")
	groupID := groupIDParam(c)
	if raw != "" && groupID == nil {
		return utils.BadRequestResponse(c, "กลุ่มไม่ถูกต้อง")
	}

	result, err := h.billService.SendToLINE(ctx, id, groupID)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to send bill to LINE", "error", err)
		return utils.BadRequestResponse(c, err.Error())
	}

	return utils.SuccessResponse(c, result)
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
