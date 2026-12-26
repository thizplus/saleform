package serviceimpl

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
)

func TestFormatMoney(t *testing.T) {
	cases := map[float64]string{
		0:         "0",
		5:         "5",
		10000:     "10,000",
		26258.5:   "26,258.50",
		0.05:      "0.05",
		1.999:     "2",
		-0.5:      "-0.50",
		-799.2:    "-799.20",
		-1385:     "-1,385",
		-12345.67: "-12,345.67",
	}
	for in, want := range cases {
		if got := formatMoney(in); got != want {
			t.Errorf("formatMoney(%v) = %q, want %q", in, got, want)
		}
	}
}

func TestBillSendError(t *testing.T) {
	quota := billSendError(fmt.Errorf("%w: body", ports.ErrLineQuotaExceeded))
	if !strings.Contains(quota.Error(), "โควตา") {
		t.Errorf("quota error = %q", quota)
	}
	other := billSendError(fmt.Errorf("LINE API error 400"))
	if strings.Contains(other.Error(), "โควตา") {
		t.Errorf("other error = %q", other)
	}
}

func TestGroupMonthByRep(t *testing.T) {
	day := func(d int) time.Time { return time.Date(2026, 12, d, 0, 0, 0, 0, time.UTC) }
	got := groupMonthByRep([]repositories.RepDailySales{
		{RawCode: "200", RawName: "A", BillDate: day(1), SalesAmount: 10010, BillCount: 2},
		{RawCode: "212", RawName: "B", BillDate: day(1), SalesAmount: 100000, BillCount: 1},
		{RawCode: "212", RawName: "B", BillDate: day(23), SalesAmount: -79920, BillCount: 0, CreditNoteAmount: 79920},
	})
	if len(got) != 2 {
		t.Fatalf("got %d reps, want 2", len(got))
	}
	if got[0].TotalSales != 100.1 || got[0].BillCount != 2 {
		t.Errorf("rep 200 = %+v", got[0])
	}
	if got[1].TotalSales != 200.8 || len(got[1].Days) != 2 || got[1].Days[1].Date != "2026-12-23" {
		t.Errorf("rep 212 = %+v", got[1])
	}
	if got[1].GrossSales != 1000 || got[1].CreditNoteAmount != 799.2 || got[1].Days[1].GrossSales != 0 {
		t.Errorf("rep 212 gross/credit = %+v", got[1])
	}
	if got[0].GrossSales != 100.1 || got[0].CreditNoteAmount != 0 {
		t.Errorf("rep 200 gross/credit = %+v", got[0])
	}
}
