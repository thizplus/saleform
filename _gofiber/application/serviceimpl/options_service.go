package serviceimpl

import (
	"context"
	"encoding/json"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/repositories"
)

type optionsServiceImpl struct {
	configRepo repositories.AppConfigRepository
}

func NewOptionsService(configRepo repositories.AppConfigRepository) *optionsServiceImpl {
	return &optionsServiceImpl{configRepo: configRepo}
}

var defaultOptions = dto.OptionsResponse{
	CustomerTypes:  []string{"ใหม่", "เก่า"},
	Stages:         []string{"เริ่มก่อสร้าง", "กำลังสร้าง", "ใกล้เสร็จ", "รอตัดสินใจ", "เสนอราคาแล้ว", "อื่นๆ"},
	LostReasons:    []string{},
	Competitors:    []string{},
	Amphoes:        []string{},
	VehiclePlates:  []string{},
	JobTypes:       []string{"สำรวจหน้างาน", "เสนอราคา", "วัดหน้างาน", "ส่งของ", "เก็บเงิน", "อื่นๆ"},
	CloseReasons:   []string{"มาช้าไปสั่งแผ่นไปแล้ว", "ราคาสู้คู่แข่งไม่ได้", "ไม่พบผู้มีอำนาจตัดสินใจ", "ใช้เจ้าเดิม/เจ้าประจำ", "คิวผลิต/ขนส่งไม่ทัน", "ใช้แผ่นเก่า/กระเบื้อง/อื่นๆ", "อื่นๆ"},
	Products:       []string{"เหล็กเส้น", "เหล็กกล่อง", "H-beam", "เหล็กตัวซี", "ไวร์เมช", "เมทัลชีท"},
}

func (s *optionsServiceImpl) GetOptions(ctx context.Context) (*dto.OptionsResponse, error) {
	resp := defaultOptions

	if cfg, err := s.configRepo.Get(ctx, "dropdown_options"); err == nil {
		var dbOpts dto.OptionsResponse
		if err := json.Unmarshal([]byte(cfg.Value), &dbOpts); err == nil {
			if len(dbOpts.CustomerTypes) > 0 {
				resp.CustomerTypes = dbOpts.CustomerTypes
			}
			if len(dbOpts.Stages) > 0 {
				resp.Stages = dbOpts.Stages
			}
			if len(dbOpts.LostReasons) > 0 {
				resp.LostReasons = dbOpts.LostReasons
			}
			if len(dbOpts.Competitors) > 0 {
				resp.Competitors = dbOpts.Competitors
			}
			if len(dbOpts.Amphoes) > 0 {
				resp.Amphoes = dbOpts.Amphoes
			}
			if len(dbOpts.VehiclePlates) > 0 {
				resp.VehiclePlates = dbOpts.VehiclePlates
			}
			if len(dbOpts.JobTypes) > 0 {
				resp.JobTypes = dbOpts.JobTypes
			}
			if len(dbOpts.CloseReasons) > 0 {
				resp.CloseReasons = dbOpts.CloseReasons
			}
			if len(dbOpts.Products) > 0 {
				resp.Products = dbOpts.Products
			}
		}
	}

	return &resp, nil
}

func (s *optionsServiceImpl) UpdateOptions(ctx context.Context, opts *dto.OptionsResponse) error {
	data, err := json.Marshal(opts)
	if err != nil {
		return err
	}
	return s.configRepo.Set(ctx, "dropdown_options", string(data))
}
