package serviceimpl

import (
	"context"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

type contactServiceImpl struct {
	contactRepo repositories.ContactRepository
}

func NewContactService(contactRepo repositories.ContactRepository) *contactServiceImpl {
	return &contactServiceImpl{contactRepo: contactRepo}
}

func (s *contactServiceImpl) List(ctx context.Context, filter *dto.ContactListFilter) (*dto.ContactListResponse, error) {
	page := filter.Page
	if page < 1 {
		page = 1
	}
	limit := filter.Limit
	if limit <= 0 || limit > 100 {
		limit = 50
	}

	repoFilter := repositories.ContactListFilter{
		Search: filter.Search,
		Hidden: filter.Hidden,
		Limit:  limit,
		Offset: (page - 1) * limit,
	}

	if filter.RepID != "" {
		uid, err := uuid.Parse(filter.RepID)
		if err == nil {
			repoFilter.RepID = &uid
		}
	}

	repoFilter.GroupID = parseUUID(filter.GroupID)

	rows, total, err := s.contactRepo.ListWithSite(ctx, repoFilter)
	if err != nil {
		return nil, err
	}

	items := make([]dto.ContactItem, 0, len(rows))
	for _, r := range rows {
		repName := r.RepNickname
		if repName == "" {
			repName = r.RepDisplayName
		}
		items = append(items, dto.ContactItem{
			ID:           r.ID.String(),
			Name:         r.Name,
			Phone:        r.Phone,
			ContactType:  r.ContactType,
			Authority:    r.Authority,
			Role:         r.Role,
			IsPrimary:    r.IsPrimary,
			SiteCode:     r.SiteCode,
			CustomerName: r.CustomerName,
			RepNickname:  repName,
			CreatedAt:    r.CreatedAt,
		})
	}

	return &dto.ContactListResponse{
		Contacts: items,
		Total:    total,
		Page:     page,
		Limit:    limit,
	}, nil
}

func (s *contactServiceImpl) SetHidden(ctx context.Context, id uuid.UUID, hidden bool) error {
	var hiddenAt *time.Time
	if hidden {
		now := time.Now()
		hiddenAt = &now
	}
	return s.contactRepo.SetAdminHidden(ctx, id, hiddenAt)
}

// carryAdminHidden คัดลอกสถานะซ่อนจากผู้ติดต่อชุดเดิมไปชุดใหม่
// จำเป็นเพราะการอัปเดตใบงานลบผู้ติดต่อเดิมแล้วสร้างใหม่ทั้งชุด
// จับคู่แบบ 1:1 — เบอร์+ชื่อตรงกันก่อน แล้วค่อยเบอร์ตรงกัน (กรณีแก้ชื่อ)
func carryAdminHidden(old []models.Contact, updated []*models.Contact) {
	used := make([]bool, len(old))
	matched := make([]bool, len(updated))
	match := func(same func(o *models.Contact, n *models.Contact) bool) {
		for i, n := range updated {
			if matched[i] {
				continue
			}
			for j := range old {
				if !used[j] && same(&old[j], n) {
					n.AdminHiddenAt = old[j].AdminHiddenAt
					used[j], matched[i] = true, true
					break
				}
			}
		}
	}
	match(func(o, n *models.Contact) bool { return o.Phone == n.Phone && o.Name == n.Name })
	match(func(o, n *models.Contact) bool { return n.Phone != "" && o.Phone == n.Phone })
}
