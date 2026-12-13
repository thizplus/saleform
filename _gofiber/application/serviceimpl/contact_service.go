package serviceimpl

import (
	"context"

	"line-sales-api/domain/dto"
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
		Limit:  limit,
		Offset: (page - 1) * limit,
	}

	if filter.RepID != "" {
		uid, err := uuid.Parse(filter.RepID)
		if err == nil {
			repoFilter.RepID = &uid
		}
	}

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
