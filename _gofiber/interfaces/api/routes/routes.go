package routes

import (
	"line-sales-api/interfaces/api/handlers"
	"line-sales-api/interfaces/api/middleware"
	"line-sales-api/pkg/config"

	"github.com/gofiber/fiber/v2"
)

type Handlers struct {
	Health      *handlers.HealthHandler
	Webhook     *handlers.WebhookHandler
	LIFFAuth    *handlers.LIFFAuthHandler
	LIFFSite    *handlers.LIFFSiteHandler
	LIFFUpload  *handlers.LIFFUploadHandler
	LIFFOptions *handlers.LIFFOptionsHandler
	// Admin
	AdminAuth      *handlers.AdminAuthHandler
	AdminSite      *handlers.AdminSiteHandler
	AdminRep       *handlers.AdminRepHandler
	AdminOptions   *handlers.AdminOptionsHandler
	AdminAnalytics *handlers.AdminAnalyticsHandler
	AdminUser      *handlers.AdminUserHandler
	AdminContact   *handlers.AdminContactHandler
	AdminCustomer  *handlers.AdminCustomerHandler
	AdminBill      *handlers.AdminBillHandler
	AdminExpress   *handlers.AdminExpressHandler
	AdminExport    *handlers.AdminExportHandler
	AdminCheckIn        *handlers.AdminCheckInHandler
	AdminDailySummary   *handlers.AdminDailySummaryHandler
	LIFFCheckIn         *handlers.LIFFCheckInHandler
	// Status checker for auth middleware
	StatusChecker *middleware.StatusChecker
}

func Setup(app *fiber.App, cfg *config.Config, h Handlers) {
	app.Use(middleware.RecoverMiddleware())
	app.Use(middleware.RequestIDMiddleware())
	app.Use(middleware.LoggerMiddleware())
	app.Use(middleware.CORSMiddleware(cfg.CORS.Origins))

	app.Get("/health", h.Health.Check)
	app.Post("/webhook/line", h.Webhook.HandleLineWebhook)

	v1 := app.Group("/api/v1")

	// LIFF auth
	v1.Post("/liff/auth", h.LIFFAuth.Auth)

	// LIFF routes
	liff := v1.Group("/liff", middleware.AuthMiddleware(cfg.JWT, "sales", h.StatusChecker))
	liff.Get("/options", h.LIFFOptions.GetOptions)
	liff.Get("/me/stats", h.LIFFSite.GetMyStats)
	liff.Get("/sites", h.LIFFSite.ListSites)
	liff.Get("/sites/check-duplicate", h.LIFFSite.CheckDuplicate)
	liff.Get("/sites/:code", h.LIFFSite.GetSite)
	liff.Post("/sites", h.LIFFSite.CreateSite)
	liff.Patch("/sites/:code", h.LIFFSite.UpdateSite)
	liff.Post("/sites/:code/follow-ups", h.LIFFSite.CreateFollowUp)
	if h.LIFFUpload != nil {
		liff.Post("/uploads", h.LIFFUpload.Upload)
	}
	liff.Get("/check-in/status", h.LIFFCheckIn.GetStatus)
	liff.Post("/check-in", h.LIFFCheckIn.CheckIn)
	liff.Post("/check-in/evening-summary", h.LIFFCheckIn.EveningSummary)

	// Admin auth
	v1.Post("/admin/auth", h.AdminAuth.Login)

	// Admin routes
	admin := v1.Group("/admin", middleware.AuthMiddleware(cfg.JWT, "admin", h.StatusChecker))
	admin.Get("/sites", h.AdminSite.ListSites)
	admin.Get("/sites/:code", h.AdminSite.GetSite)
	admin.Patch("/sites/:code", h.AdminSite.UpdateSite)
	admin.Post("/sites/:code/notes", h.AdminSite.AddNote)
	admin.Post("/sites/bulk-assign", h.AdminSite.BulkAssign)
	admin.Patch("/sites/:code/reports/:reportId", h.AdminSite.UpdateReport)
	admin.Get("/reps", h.AdminRep.ListReps)
	admin.Patch("/reps/:id", middleware.AdminOnlyMiddleware(), h.AdminRep.UpdateRep)
	admin.Get("/groups", h.AdminRep.ListGroups)
	admin.Post("/groups/refresh", middleware.AdminOnlyMiddleware(), h.AdminRep.RefreshGroups)
	admin.Put("/groups/:id/settings", middleware.AdminOnlyMiddleware(), h.AdminRep.ConfigureGroup)
	admin.Patch("/groups/:id", middleware.AdminOnlyMiddleware(), h.AdminRep.UpdateGroup)
	admin.Delete("/groups/:id", middleware.AdminOnlyMiddleware(), h.AdminRep.DeleteGroup)
	admin.Get("/options", h.AdminOptions.GetOptions)
	admin.Put("/options", middleware.AdminOnlyMiddleware(), h.AdminOptions.UpdateOptions)

	// Analytics
	analytics := admin.Group("/analytics")
	analytics.Get("/summary", h.AdminAnalytics.Summary)
	analytics.Get("/by-rep", h.AdminAnalytics.ByRep)
	analytics.Get("/trend", h.AdminAnalytics.Trend)
	analytics.Get("/by-area", h.AdminAnalytics.ByArea)
	analytics.Get("/lost-reasons", h.AdminAnalytics.LostReasons)
	analytics.Get("/activity", h.AdminAnalytics.Activity)
	analytics.Get("/recent-activity", h.AdminAnalytics.RecentActivity)

	// Users (admin only)
	admin.Get("/users", middleware.AdminOnlyMiddleware(), h.AdminUser.ListUsers)
	admin.Post("/users", middleware.AdminOnlyMiddleware(), h.AdminUser.CreateUser)
	admin.Patch("/users/:id", middleware.AdminOnlyMiddleware(), h.AdminUser.UpdateUser)
	admin.Get("/users/pending-line", middleware.AdminOnlyMiddleware(), h.AdminUser.ListPendingLineUsers)

	// Contacts
	admin.Get("/contacts", h.AdminContact.ListContacts)
	admin.Patch("/contacts/:id", middleware.AdminOnlyMiddleware(), h.AdminContact.SetHidden)

	// Customers (Express master data)
	admin.Get("/customers", h.AdminCustomer.ListCustomers)
	admin.Get("/customers/stats", h.AdminCustomer.GetStats)
	admin.Post("/customers/import", h.AdminCustomer.ImportXLSX)
	admin.Patch("/customers/:id", h.AdminCustomer.UpdateCustomer)

	// Express sources
	admin.Get("/express", h.AdminExpress.List)
	admin.Post("/express", middleware.AdminOnlyMiddleware(), h.AdminExpress.Create)
	admin.Patch("/express/:id", middleware.AdminOnlyMiddleware(), h.AdminExpress.Update)

	// Bill summary
	admin.Get("/bill-summary", h.AdminBill.ListByMonth)
	admin.Post("/bill-summary/upload", h.AdminBill.Upload)
	admin.Get("/bill-summary/month-by-rep", h.AdminBill.MonthByRep)
	admin.Get("/bill-summary/:id", h.AdminBill.GetByID)
	admin.Get("/bill-summary/:id/preview", h.AdminBill.Preview)
	admin.Post("/bill-summary/:id/send", h.AdminBill.SendToLINE)
	admin.Delete("/bill-summary/:id", h.AdminBill.Delete)

	// Export
	admin.Get("/export/sites", h.AdminExport.ExportSites)

	// Check-ins
	admin.Get("/check-ins", h.AdminCheckIn.ListByDate)
	admin.Get("/check-ins/summary", h.AdminCheckIn.TeamSummary)
	admin.Get("/check-ins/summary/:repId", h.AdminCheckIn.RepSummary)

	// Daily summary config
	if h.AdminDailySummary != nil {
		admin.Get("/daily-summary", h.AdminDailySummary.GetConfig)
		admin.Put("/daily-summary", h.AdminDailySummary.UpdateConfig)
		admin.Post("/daily-summary/test", h.AdminDailySummary.TestSend)
	}
}
