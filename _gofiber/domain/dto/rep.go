package dto

import "time"

type RepResponse struct {
	ID           string    `json:"id"`
	LineUserID   string    `json:"lineUserId"`
	DisplayName  string    `json:"displayName"`
	PictureURL   string    `json:"pictureUrl"`
	Nickname     string    `json:"nickname"`
	EmployeeCode string    `json:"employeeCode"`
	Area         string    `json:"area"`
	Role         string    `json:"role"`
	Status       string    `json:"status"`
	IsAdmin      bool      `json:"isAdmin"`
	LineGroupID  *string   `json:"lineGroupId"`
	LineGroupStatus string `json:"lineGroupStatus"` // multiple, none, ว่าง = ปกติ
	CreatedAt    time.Time `json:"createdAt"`
}

type UpdateRepRequest struct {
	Nickname     *string `json:"nickname"`
	EmployeeCode *string `json:"employeeCode"`
	Area         *string `json:"area"`
	Role         *string `json:"role"`
	Status       *string `json:"status"`
	IsAdmin      *bool   `json:"isAdmin"`
	LineGroupID  *string `json:"lineGroupId"` // "" = เอาออกจากกลุ่ม
}
