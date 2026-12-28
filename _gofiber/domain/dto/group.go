package dto

import "time"

type GroupResponse struct {
	ID              string     `json:"id"`
	GroupID         string     `json:"groupId"`
	GroupName       string     `json:"groupName"`
	IsSalesGroup    bool       `json:"isSalesGroup"`
	ExpressSourceID *string    `json:"expressSourceId"` // null = ยังไม่ได้เลือก
	MemberCount     int        `json:"memberCount"`
	RepCount        int        `json:"repCount"`
	ReceivesSummary bool       `json:"receivesSummary"` // ถูกเลือกให้รับสรุป/แจ้งเตือนอยู่
	LeftAt          *time.Time `json:"leftAt"`          // บอทไม่อยู่ในกลุ่มแล้ว
	CreatedAt       time.Time  `json:"createdAt"`
}

type UpdateGroupRequest struct {
	IsSalesGroup *bool `json:"isSalesGroup"`
}

// ConfigureGroupRequest ตั้งค่ากลุ่ม: Express ที่ใช้ และเซลล์ทั้งหมดของกลุ่ม (คนที่ไม่อยู่ในรายการจะถูกเอาออก)
type ConfigureGroupRequest struct {
	ExpressSourceID string   `json:"expressSourceId"`
	RepIDs          []string `json:"repIds"`
}

// RefreshGroupsResponse ผลการดึงข้อมูลกลุ่มจาก LINE
type RefreshGroupsResponse struct {
	Updated int `json:"updated"`
	Left    int `json:"left"`
	Failed  int `json:"failed"`
}
