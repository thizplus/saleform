package serviceimpl

import (
	"context"
	"errors"
	"testing"

	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
	"line-sales-api/domain/webhook"

	"github.com/google/uuid"
)

type memberGroupRepo struct {
	repositories.LineGroupRepository
	groups []models.LineGroup
}

func (r memberGroupRepo) List(context.Context) ([]models.LineGroup, error) { return r.groups, nil }

type memberRepRepo struct {
	repositories.SalesRepRepository
	rep models.SalesRep
}

func (r *memberRepRepo) ListActive(context.Context) ([]models.SalesRep, error) {
	return []models.SalesRep{r.rep}, nil
}

func (r *memberRepRepo) UpdateLineGroup(_ context.Context, _ uuid.UUID, groupID *uuid.UUID, status string) error {
	r.rep.LineGroupID, r.rep.LineGroupStatus = groupID, status
	return nil
}

type memberSiteRepo struct {
	repositories.SiteRepository
	moved int
}

func (r *memberSiteRepo) MoveToOwnerGroup(context.Context, []uuid.UUID) error {
	r.moved++
	return nil
}

type memberMessenger struct {
	ports.LineMessenger
	in     map[string]bool
	broken string
}

func (m memberMessenger) GetGroupMemberProfile(_ context.Context, groupID, _ string) (*ports.LineProfile, error) {
	if groupID == m.broken {
		return nil, errors.New("LINE ล่ม")
	}
	if !m.in[groupID] {
		return nil, ports.ErrLineMemberNotFound
	}
	return &ports.LineProfile{}, nil
}

type plainTx struct{}

func (plainTx) WithTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func TestSyncMembers(t *testing.T) {
	express := uuid.New()
	g1 := models.LineGroup{BaseModel: models.BaseModel{ID: uuid.New()}, GroupID: "C1", ExpressSourceID: &express}
	g2 := models.LineGroup{BaseModel: models.BaseModel{ID: uuid.New()}, GroupID: "C2", ExpressSourceID: &express}
	unset := models.LineGroup{BaseModel: models.BaseModel{ID: uuid.New()}, GroupID: "C3"}

	tests := []struct {
		name       string
		in         []string
		broken     string
		admin      bool
		only       []string
		wantGroup  uuid.UUID
		wantStatus string
		wantMoved  int
	}{
		{name: "อยู่กลุ่มเดิม", in: []string{"C1"}, wantGroup: g1.ID},
		{name: "ย้ายกลุ่มแล้ว", in: []string{"C2"}, wantGroup: g2.ID, wantMoved: 1},
		{name: "อยู่สองกลุ่ม ไม่ย้าย", in: []string{"C1", "C2"}, wantGroup: g1.ID, wantStatus: models.LineGroupStatusMultiple},
		{name: "ไม่อยู่กลุ่มไหน คงเดิม", wantGroup: g1.ID, wantStatus: models.LineGroupStatusNone},
		{name: "กลุ่มที่ยังไม่ตั้งค่าไม่นับ", in: []string{"C1", "C3"}, wantGroup: g1.ID},
		{name: "เช็คไม่ครบ ไม่เดา", in: []string{"C2"}, broken: "C1", wantGroup: g1.ID},
		{name: "แอดมินไม่ย้าย", in: []string{"C2"}, admin: true, wantGroup: g1.ID},
		{name: "event ของคนอื่น", in: []string{"C2"}, only: []string{"Uother"}, wantGroup: g1.ID},
		{name: "event ของคนนี้", in: []string{"C2"}, only: []string{"U1"}, wantGroup: g2.ID, wantMoved: 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			in := map[string]bool{}
			for _, id := range tt.in {
				in[id] = true
			}
			current := g1.ID
			reps := &memberRepRepo{rep: models.SalesRep{LineUserID: "U1", LineGroupID: &current, IsAdmin: tt.admin}}
			sites := &memberSiteRepo{}
			s := &groupServiceImpl{
				groupRepo: memberGroupRepo{groups: []models.LineGroup{g1, g2, unset}}, repRepo: reps, siteRepo: sites,
				txManager: plainTx{}, lineMessenger: memberMessenger{in: in, broken: tt.broken},
			}
			result, err := s.SyncMembers(context.Background(), tt.only)
			if err != nil {
				t.Fatal(err)
			}
			if *reps.rep.LineGroupID != tt.wantGroup || reps.rep.LineGroupStatus != tt.wantStatus || len(result.Moved) != tt.wantMoved {
				t.Fatalf("got group=%v status=%q moved=%d", *reps.rep.LineGroupID, reps.rep.LineGroupStatus, len(result.Moved))
			}
			if tt.wantMoved > 0 && sites.moved == 0 {
				t.Fatal("ใบงานต้องย้ายตามเซลล์")
			}
		})
	}
}

func TestParseChangedMembers(t *testing.T) {
	body := []byte(`{"events":[
		{"type":"memberJoined","source":{"type":"group","groupId":"C1"},"joined":{"members":[{"type":"user","userId":"U1"}]}},
		{"type":"memberLeft","source":{"type":"group","groupId":"C2"},"left":{"members":[{"type":"user","userId":"U1"},{"type":"user","userId":"U2"}]}},
		{"type":"message","source":{"type":"group","groupId":"C1","userId":"U3"},"message":{"id":"1","type":"text"}}]}`)
	got := webhook.ParseChangedMembers(body)
	if len(got) != 2 || got[0] != "U1" || got[1] != "U2" {
		t.Fatalf("got %v", got)
	}
}
