package serviceimpl

import (
	"context"
	"testing"
	"time"

	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type fakeGroupRepo struct {
	repositories.LineGroupRepository
	group *models.LineGroup
}

func (r *fakeGroupRepo) FindByGroupID(context.Context, string) (*models.LineGroup, error) {
	if r.group == nil {
		return nil, nil
	}
	g := *r.group
	return &g, nil
}

func (r *fakeGroupRepo) Create(_ context.Context, g *models.LineGroup) error {
	r.group = g
	return nil
}

func (r *fakeGroupRepo) Update(_ context.Context, g *models.LineGroup) error {
	r.group = g
	return nil
}

func (r *fakeGroupRepo) Restore(context.Context, uuid.UUID) error {
	r.group.DeletedAt = gorm.DeletedAt{}
	return nil
}

type fakeMessenger struct {
	ports.LineMessenger
	name string
	err  error
}

func (m fakeMessenger) GetGroupSummary(context.Context, string) (*ports.LineGroupSummary, error) {
	if m.err != nil {
		return nil, m.err
	}
	return &ports.LineGroupSummary{GroupName: m.name}, nil
}

func (m fakeMessenger) GetGroupMemberCount(context.Context, string) (int, error) { return 7, nil }

func TestSyncGroup(t *testing.T) {
	now := time.Now()
	fresh := models.BaseModel{ID: uuid.New(), UpdatedAt: now}
	stale := models.BaseModel{ID: uuid.New(), UpdatedAt: now.Add(-48 * time.Hour)}
	deleted := models.BaseModel{ID: uuid.New(), UpdatedAt: now, DeletedAt: gorm.DeletedAt{Time: now, Valid: true}}

	tests := []struct {
		name        string
		before      *models.LineGroup
		event       string
		wantName    string
		wantLeft    bool
		wantDeleted bool
	}{
		{"กลุ่มใหม่", nil, "join", "ใหม่", false, false},
		{"ข้อความปกติไม่ดึงซ้ำ", &models.LineGroup{BaseModel: fresh, GroupName: "เดิม"}, "message", "เดิม", false, false},
		{"เกินหนึ่งวันดึงชื่อใหม่", &models.LineGroup{BaseModel: stale, GroupName: "เดิม"}, "message", "ใหม่", false, false},
		{"บอทออก", &models.LineGroup{BaseModel: fresh, GroupName: "เดิม"}, "leave", "เดิม", true, false},
		{"บอทกลับเข้า", &models.LineGroup{BaseModel: fresh, GroupName: "เดิม", LeftAt: &now}, "join", "ใหม่", false, false},
		{"ลบแล้วเชิญใหม่ ต้องกลับมา", &models.LineGroup{BaseModel: deleted, GroupName: "เดิม"}, "join", "ใหม่", false, false},
		{"ลบแล้วมีคนพิมพ์ ไม่กลับมาเอง", &models.LineGroup{BaseModel: deleted, GroupName: "เดิม"}, "message", "เดิม", false, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			repo := &fakeGroupRepo{group: tt.before}
			s := &webhookServiceImpl{lineGroupRepo: repo, lineMessenger: fakeMessenger{name: "ใหม่"}}
			s.syncGroup(context.Background(), "C1", tt.event)
			g := repo.group
			if g.GroupName != tt.wantName || (g.LeftAt != nil) != tt.wantLeft || g.DeletedAt.Valid != tt.wantDeleted {
				t.Fatalf("got name=%q left=%v deleted=%v", g.GroupName, g.LeftAt, g.DeletedAt.Valid)
			}
		})
	}
}

func TestRefreshLineGroupMarksLeft(t *testing.T) {
	g := &models.LineGroup{GroupName: "เดิม"}
	if err := refreshLineGroup(context.Background(), fakeMessenger{err: ports.ErrLineGroupNotFound}, g); err != nil {
		t.Fatal(err)
	}
	if g.LeftAt == nil || g.GroupName != "เดิม" {
		t.Fatalf("got %+v", g)
	}
}

func TestValidExpressName(t *testing.T) {
	id := uuid.New()
	sources := []models.ExpressSource{{BaseModel: models.BaseModel{ID: id}, Name: "Express 1"}}
	if _, err := validExpressName(sources, uuid.Nil, " express 1 "); err == nil {
		t.Error("ชื่อซ้ำต้องไม่ผ่าน")
	}
	if _, err := validExpressName(sources, uuid.Nil, "  "); err == nil {
		t.Error("ชื่อว่างต้องไม่ผ่าน")
	}
	if name, err := validExpressName(sources, id, " Express 1 "); err != nil || name != "Express 1" {
		t.Errorf("แก้ชื่อตัวเองต้องผ่าน: %q %v", name, err)
	}
}
