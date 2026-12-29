package ports

import (
	"context"
	"errors"
)

// ErrLineQuotaExceeded โควตาข้อความ LINE ของเดือนนี้เต็ม
var ErrLineQuotaExceeded = errors.New("LINE monthly message quota exceeded")

// ErrLineGroupNotFound ไม่มีกลุ่มนี้ หรือบอทไม่ได้อยู่ในกลุ่มแล้ว
var ErrLineGroupNotFound = errors.New("LINE group not found or bot is not a member")

// ErrLineMemberNotFound ผู้ใช้ไม่ได้อยู่ในกลุ่มนี้
var ErrLineMemberNotFound = errors.New("LINE user is not a member of the group")

// LineAuthVerifier verifies LIFF ID tokens
type LineAuthVerifier interface {
	VerifyIDToken(ctx context.Context, idToken string, channelID string) (*LineIDTokenClaims, error)
}

type LineIDTokenClaims struct {
	Sub     string // LINE user ID
	Name    string
	Picture string
}

// LineMessenger sends messages via LINE Messaging API
type LineMessenger interface {
	ReplyMessage(ctx context.Context, replyToken string, messages ...any) error
	PushMessage(ctx context.Context, to string, messages ...any) error
	GetGroupMemberProfile(ctx context.Context, groupID string, userID string) (*LineProfile, error)
	GetGroupSummary(ctx context.Context, groupID string) (*LineGroupSummary, error)
	GetGroupMemberCount(ctx context.Context, groupID string) (int, error)
}

type LineGroupSummary struct {
	GroupID    string `json:"groupId"`
	GroupName  string `json:"groupName"`
	PictureURL string `json:"pictureUrl"`
}

type LineProfile struct {
	UserID      string
	DisplayName string
	PictureURL  string
}

// LineContentFetcher downloads media from LINE
type LineContentFetcher interface {
	GetMessageContent(ctx context.Context, messageID string) ([]byte, string, error) // data, contentType, error
}
