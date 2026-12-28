package di

import (
	"context"

	"line-sales-api/application/serviceimpl"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
	"line-sales-api/domain/services"
	"line-sales-api/infrastructure/postgres"
	infraredis "line-sales-api/infrastructure/redis"
	"line-sales-api/infrastructure/line"
	"line-sales-api/infrastructure/storage"
	"line-sales-api/interfaces/api/handlers"
	"line-sales-api/interfaces/api/middleware"
	"line-sales-api/pkg/config"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type Container struct {
	Config  *config.Config
	DB      *gorm.DB
	Redis   *infraredis.RedisClient
	Storage ports.ObjectStorage

	// Services
	WebhookService services.WebhookService
	AuthService    services.AuthService
	SiteService    services.SiteService
	UploadService  services.UploadService

	// LIFF Handlers
	HealthHandler      *handlers.HealthHandler
	WebhookHandler     *handlers.WebhookHandler
	LIFFAuthHandler    *handlers.LIFFAuthHandler
	LIFFSiteHandler    *handlers.LIFFSiteHandler
	LIFFUploadHandler  *handlers.LIFFUploadHandler
	LIFFOptionsHandler *handlers.LIFFOptionsHandler

	// Admin Handlers
	AdminAuthHandler      *handlers.AdminAuthHandler
	AdminSiteHandler      *handlers.AdminSiteHandler
	AdminRepHandler       *handlers.AdminRepHandler
	AdminOptionsHandler   *handlers.AdminOptionsHandler
	AdminAnalyticsHandler *handlers.AdminAnalyticsHandler
	AdminUserHandler      *handlers.AdminUserHandler
	AdminExportHandler    *handlers.AdminExportHandler
	AdminCheckInHandler        *handlers.AdminCheckInHandler
	AdminContactHandler        *handlers.AdminContactHandler
	AdminCustomerHandler       *handlers.AdminCustomerHandler
	AdminBillHandler           *handlers.AdminBillHandler
	AdminExpressHandler        *handlers.AdminExpressHandler
	AdminDailySummaryHandler   *handlers.AdminDailySummaryHandler
	LIFFCheckInHandler         *handlers.LIFFCheckInHandler
	StatusChecker              *middleware.StatusChecker

	// Services exposed for scheduler
	DailySummaryService *serviceimpl.DailySummaryService
	BillService         services.BillService
	BillUploadRepo      repositories.BillUploadRepository
	AppConfigRepo       repositories.AppConfigRepository
}

func NewContainer(cfg *config.Config) *Container {
	c := &Container{Config: cfg}

	// Infrastructure
	c.DB = postgres.Connect(cfg.DB)
	postgres.AutoMigrate(c.DB)
	c.Redis = infraredis.Connect(cfg.Redis)

	if cfg.R2.AccessKeyID != "" {
		c.Storage = storage.NewR2Storage(cfg.R2)
	}

	txManager := postgres.NewTxManager(c.DB)
	repos := newRepositories(c.DB)

	// LINE Messenger (ถ้ามี access token)
	var lineMessenger ports.LineMessenger
	if cfg.LINE.ChannelAccessToken != "" {
		lineMessenger = line.NewMessenger(cfg.LINE.ChannelAccessToken)
	}

	// Services
	c.WebhookService = serviceimpl.NewWebhookService(cfg.LINE, repos.lineEvent, repos.lineGroup, repos.salesRep, lineMessenger)
	c.AuthService = serviceimpl.NewAuthService(cfg.JWT, cfg.LINE, repos.salesRep, repos.adminUser, repos.site)
	c.SiteService = serviceimpl.NewSiteService(repos.site, repos.siteReport, repos.contact, repos.mediaFile, repos.siteCodeCounter, repos.salesRep, repos.lineEvent, txManager, cfg.R2.PublicURL, cfg.LINE.LiffID, lineMessenger)

	if c.Storage != nil {
		c.UploadService = serviceimpl.NewUploadService(c.Storage, repos.mediaFile)
	}

	repService := serviceimpl.NewRepService(repos.salesRep, repos.lineGroup)
	groupService := serviceimpl.NewGroupService(repos.lineGroup, repos.salesRep, repos.appConfig, repos.expressSource, txManager, lineMessenger)
	optionsService := serviceimpl.NewOptionsService(repos.appConfig)

	// LIFF Handlers
	c.HealthHandler = handlers.NewHealthHandler()
	c.WebhookHandler = handlers.NewWebhookHandler(c.WebhookService)
	c.LIFFAuthHandler = handlers.NewLIFFAuthHandler(c.AuthService)
	c.LIFFSiteHandler = handlers.NewLIFFSiteHandler(c.SiteService)
	c.LIFFOptionsHandler = handlers.NewLIFFOptionsHandler(optionsService)
	if c.UploadService != nil {
		c.LIFFUploadHandler = handlers.NewLIFFUploadHandler(c.UploadService)
	}

	// Admin Handlers
	c.AdminAuthHandler = handlers.NewAdminAuthHandler(c.AuthService)
	c.AdminSiteHandler = handlers.NewAdminSiteHandler(c.SiteService)
	c.AdminRepHandler = handlers.NewAdminRepHandler(repService, groupService)
	c.AdminOptionsHandler = handlers.NewAdminOptionsHandler(optionsService)

	analyticsService := serviceimpl.NewAnalyticsService(repos.analytics, repos.salesRep)
	c.AdminAnalyticsHandler = handlers.NewAdminAnalyticsHandler(analyticsService)
	c.AdminUserHandler = handlers.NewAdminUserHandler(repos.adminUser, repos.salesRep)
	contactService := serviceimpl.NewContactService(repos.contact)
	c.AdminContactHandler = handlers.NewAdminContactHandler(contactService)
	customerService := serviceimpl.NewCustomerService(repos.customer, repos.expressSource)
	c.AdminCustomerHandler = handlers.NewAdminCustomerHandler(customerService)

	// Daily summary (ต้องสร้างก่อน BillService)
	c.DailySummaryService = serviceimpl.NewDailySummaryService(c.DB, repos.appConfig, lineMessenger)

	billService := serviceimpl.NewBillService(repos.billUpload, repos.salesRep, repos.customer, repos.appConfig, repos.expressSource, lineMessenger, c.DailySummaryService)
	c.BillService = billService
	c.BillUploadRepo = repos.billUpload
	c.AdminBillHandler = handlers.NewAdminBillHandler(billService)
	c.AdminExpressHandler = handlers.NewAdminExpressHandler(serviceimpl.NewExpressService(repos.expressSource))
	c.AdminExportHandler = handlers.NewAdminExportHandler(c.SiteService)

	checkInService := serviceimpl.NewCheckInService(repos.checkIn, repos.salesRep, repos.lineEvent, lineMessenger, cfg.R2.PublicURL)
	c.LIFFCheckInHandler = handlers.NewLIFFCheckInHandler(checkInService)
	c.AdminCheckInHandler = handlers.NewAdminCheckInHandler(checkInService)

	c.AppConfigRepo = repos.appConfig
	c.StatusChecker = &middleware.StatusChecker{
		SalesRepRepo: repos.salesRep,
		AdminRepo:    repos.adminUser,
	}

	// Seed default admin (dev only)
	if cfg.App.Env == "development" {
		seedAdmin(repos.adminUser)
	}

	return c
}

func seedAdmin(repo repositories.AdminUserRepository) {
	ctx := context.Background()
	if _, err := repo.GetByEmail(ctx, "admin@puekk.com"); err == nil {
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte("admin1234"), bcrypt.DefaultCost)
	admin := &models.AdminUser{
		BaseModel:    models.BaseModel{ID: uuid.New()},
		Email:        "admin@puekk.com",
		PasswordHash: string(hash),
		DisplayName:  "Admin",
		Role:         "admin",
		IsActive:     true,
	}
	_ = repo.Create(ctx, admin)
}
