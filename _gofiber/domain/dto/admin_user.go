package dto

import "time"

type AdminUserResponse struct {
	ID          string    `json:"id"`
	Email       string    `json:"email"`
	DisplayName string    `json:"displayName"`
	Role        string    `json:"role"`
	IsActive    bool      `json:"isActive"`
	LineUserID  string    `json:"lineUserId,omitempty"`
	LineName    string    `json:"lineName,omitempty"`
	LinePicture string    `json:"linePicture,omitempty"`
	CreatedAt   time.Time `json:"createdAt"`
}

type CreateAdminUserRequest struct {
	Email       string `json:"email" validate:"required,email"`
	Password    string `json:"password" validate:"required,min=6"`
	DisplayName string `json:"displayName" validate:"required"`
	Role        string `json:"role" validate:"required,oneof=admin office viewer"`
}

type UpdateAdminUserRequest struct {
	DisplayName *string `json:"displayName"`
	Role        *string `json:"role"`
	IsActive    *bool   `json:"isActive"`
	Password    *string `json:"password"`
	LineUserID  *string `json:"lineUserId"` // ผูก LINE account
}

// Pending LINE users สำหรับ dropdown ใน Admin Dashboard
type PendingLineUser struct {
	ID          string `json:"id"` // SalesRep ID
	LineUserID  string `json:"lineUserId"`
	DisplayName string `json:"displayName"`
	PictureURL  string `json:"pictureUrl"`
}
