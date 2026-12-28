package dto

import "time"

type ContactListFilter struct {
	RepID  string `query:"repId"`
	GroupID string `query:"groupId"`
	Search string `query:"q"`
	Hidden bool   `query:"hidden"`
	Page   int    `query:"page"`
	Limit  int    `query:"limit"`
}

type ContactItem struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Phone        string    `json:"phone"`
	ContactType  string    `json:"contactType"`
	Authority    string    `json:"authority"`
	Role         string    `json:"role"`
	IsPrimary    bool      `json:"isPrimary"`
	SiteCode     string    `json:"siteCode"`
	CustomerName string    `json:"customerName"`
	RepNickname  string    `json:"repNickname"`
	CreatedAt    time.Time `json:"createdAt"`
}

type SetContactHiddenRequest struct {
	Hidden *bool `json:"hidden" validate:"required"`
}

type ContactListResponse struct {
	Contacts []ContactItem `json:"contacts"`
	Total    int64         `json:"total"`
	Page     int           `json:"page"`
	Limit    int           `json:"limit"`
}
