package serviceimpl

import (
	"bufio"
	"fmt"
	"io"
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"

	"golang.org/x/text/encoding/charmap"
	"golang.org/x/text/transform"
)

// ParsedBill — ผลจาก parse ไฟล์ TXT จาก Express
type ParsedBill struct {
	DateFrom    time.Time
	DateTo      time.Time
	ReportDate  time.Time
	Items       []ParsedBillItem
	TotalSales  int64
	TotalCost   int64
	TotalProfit int64
	ProfitPct   float64
}

type ParsedBillItem struct {
	FullName      string   // เช่น "กฤติมา (ฝน)"
	Nickname      string   // เช่น "ฝน"
	RepCode       string   // เช่น "211"
	Deposit       int64    // satang
	Sales         int64    // ยอดขาย (satang)
	Cost          int64    // ต้นทุน (satang)
	Profit        int64    // กำไร (satang)
	ProfitPct     float64  // %กำไร
	BillCount         int      // จำนวนบิล (IV/I7 lines)
	CreditNoteCount   int      // จำนวนลดหนี้ (SR/S7 lines)
	CreditNoteAmount  int64    // ยอดลดหนี้รวม (satang)
	CustomerCodes     []string // รหัสลูกค้าจากแต่ละบิล — ทุก code อยู่ในสังกัด RepCode
}

var (
	// วันที่จาก   17 พ.ย. 2569ถึง  17 พ.ย. 2569
	dateRangeRe = regexp.MustCompile(`วันที่จาก\s+(.+?)\s*ถึง\s+(.+?)(?:\s{2,}|$)`)
	// วันที่ : 18/11/69
	reportDateRe = regexp.MustCompile(`วันที่\s*:\s*(\d{1,2}/\d{1,2}/\d{2,4})`)
	// "  พนักงานขาย : กฤติมา (ฝน) /211"
	repHeaderRe = regexp.MustCompile(`พนักงานขาย\s*:\s*(.+?)\s*/(\d+)`)
	// "  รวม กฤติมา (ฝน) /211 ... ตัวเลข..."
	repTotalRe = regexp.MustCompile(`^\s*รวม\s+.+?/(\d+)\s+`)
	// "  IV6911168    17/11/69 ส229 ..."  — invoice line (IV=ธรรมดา, I7=ใบกำกับภาษี)
	invoiceRe = regexp.MustCompile(`^\s*((?:IV|I7)\d+)\s+\d{1,2}/\d{1,2}/\d{2,4}\s+([ก-ฮa-zA-Z]\S*)\s+`)
	// "  SR6911009    17/11/69 ส001 ..."  — credit note (SR=ธรรมดา, S7=ใบกำกับภาษี)
	creditNoteRe = regexp.MustCompile(`^\s*((?:SR|S7)\d+)\s+\d{1,2}/\d{1,2}/\d{2,4}\s+([ก-ฮa-zA-Z]\S*)\s+`)
	// ดึงชื่อเล่นจากวงเล็บ
	nicknameRe = regexp.MustCompile(`\(([^)]+)\)`)
	// แถวรวมทั้งสิ้น
	totalLineRe = regexp.MustCompile(`^รวมทั้งสิ้น`)
)

// ParseBillTXT อ่านไฟล์ TXT จาก Express (Windows-874, รองรับทั้งแบบสรุปและแบบรายบิล)
func ParseBillTXT(reader io.Reader) (*ParsedBill, error) {
	decoder := charmap.Windows874.NewDecoder()
	utf8Reader := transform.NewReader(reader, decoder)

	scanner := bufio.NewScanner(utf8Reader)
	// เพิ่ม buffer สำหรับบรรทัดยาว
	buf := make([]byte, 0, 64*1024)
	scanner.Buffer(buf, 1024*1024)

	bill := &ParsedBill{}
	var items []ParsedBillItem

	// State สำหรับ rep ปัจจุบัน
	var curRep *ParsedBillItem

	for scanner.Scan() {
		line := scanner.Text()
		// Strip double quotes (ARSA_ASD format)
		line = strings.Trim(line, "\"")

		// Parse date range
		if m := dateRangeRe.FindStringSubmatch(line); m != nil {
			bill.DateFrom = parseThaiDate(strings.TrimSpace(m[1]))
			bill.DateTo = parseThaiDate(strings.TrimSpace(m[2]))
		}

		// Parse report date
		if m := reportDateRe.FindStringSubmatch(line); m != nil {
			bill.ReportDate = parseShortDate(m[1])
		}

		// Skip separators
		if strings.HasPrefix(line, "---") || strings.HasPrefix(line, "===") {
			continue
		}

		// พนักงานขาย : ชื่อ /รหัส — เริ่ม rep ใหม่
		if m := repHeaderRe.FindStringSubmatch(line); m != nil {
			nameRaw := strings.TrimSpace(m[1])
			code := m[2]
			nickname := ""
			if nm := nicknameRe.FindStringSubmatch(nameRaw); nm != nil {
				nickname = nm[1]
			}
			curRep = &ParsedBillItem{
				FullName: nameRaw,
				Nickname: nickname,
				RepCode:  code,
			}
			continue
		}

		// Invoice line (IV/I7) — นับบิล + ดึงรหัสลูกค้า
		if curRep != nil {
			if m := invoiceRe.FindStringSubmatch(line); m != nil {
				curRep.BillCount++
				custCode := m[2]
				curRep.CustomerCodes = append(curRep.CustomerCodes, custCode)
				continue
			}
		}

		// Credit note line (SR/S7) — นับลดหนี้ + ดึงยอดเงิน
		if curRep != nil {
			if creditNoteRe.MatchString(line) {
				curRep.CreditNoteCount++
				// ยอดเสนอ* อยู่ตำแหน่ง [-4] จากท้าย (เหมือน IV)
				nums := parseNumbers(line)
				if len(nums) >= 4 {
					curRep.CreditNoteAmount += toSatang(nums[len(nums)-4])
				}
				continue
			}
		}

		// รวม {name} /{code} — สรุป rep
		if m := repTotalRe.FindStringSubmatch(line); m != nil && curRep != nil {
			code := m[1]
			if code == curRep.RepCode {
				// ดึงตัวเลขจากส่วนหลัง
				numPart := line[repTotalRe.FindStringIndex(line)[1]:]
				nums := parseNumbers(numPart)
				if len(nums) >= 6 {
					curRep.Deposit = toSatang(nums[0])
					// ค้นหา ยอดขาย* ต้นทุน กำไร — อยู่ 3 ตัวสุดท้ายก่อน %
					curRep.Sales = toSatang(nums[len(nums)-4])
					curRep.Cost = toSatang(nums[len(nums)-3])
					curRep.Profit = toSatang(nums[len(nums)-2])
					curRep.ProfitPct = nums[len(nums)-1]
				}
				items = append(items, *curRep)
				curRep = nil
			}
			continue
		}

		// รวมทั้งสิ้น
		if totalLineRe.MatchString(line) {
			nums := parseNumbers(line)
			if len(nums) >= 4 {
				bill.TotalSales = toSatang(nums[len(nums)-4])
				bill.TotalCost = toSatang(nums[len(nums)-3])
				bill.TotalProfit = toSatang(nums[len(nums)-2])
				bill.ProfitPct = nums[len(nums)-1]
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("อ่านไฟล์ผิดพลาด: %w", err)
	}

	bill.Items = items
	if len(items) == 0 {
		return nil, fmt.Errorf("ไม่พบข้อมูลพนักงานขายในไฟล์")
	}

	return bill, nil
}

// parseNumbers ดึงตัวเลขทั้งหมดจาก string (รองรับ comma, วงเล็บ)
func parseNumbers(s string) []float64 {
	s = strings.ReplaceAll(s, "(", " ")
	s = strings.ReplaceAll(s, ")", " ")
	s = strings.ReplaceAll(s, "E", " ")
	s = strings.ReplaceAll(s, "F", " ")

	var nums []float64
	parts := strings.Fields(s)
	for _, p := range parts {
		p = strings.ReplaceAll(p, ",", "")
		if f, err := strconv.ParseFloat(p, 64); err == nil {
			nums = append(nums, f)
		}
	}
	return nums
}

// toSatang แปลง float (บาท) → int64 (สตางค์)
func toSatang(baht float64) int64 {
	return int64(math.Round(baht * 100))
}

// parseThaiDate แปลง "17 พ.ย. 2569" → time.Time
func parseThaiDate(s string) time.Time {
	thaiMonths := map[string]int{
		"ม.ค.": 1, "ก.พ.": 2, "มี.ค.": 3, "เม.ย.": 4,
		"พ.ค.": 5, "มิ.ย.": 6, "ก.ค.": 7, "ส.ค.": 8,
		"ก.ย.": 9, "ต.ค.": 10, "พ.ย.": 11, "ธ.ค.": 12,
	}

	parts := strings.Fields(s)
	if len(parts) < 3 {
		return time.Time{}
	}

	day, _ := strconv.Atoi(parts[0])
	month := thaiMonths[parts[1]]
	year, _ := strconv.Atoi(parts[2])
	if year > 2500 {
		year -= 543
	}

	return time.Date(year, time.Month(month), day, 0, 0, 0, 0, time.UTC)
}

// parseShortDate แปลง "18/11/69" → time.Time
func parseShortDate(s string) time.Time {
	parts := strings.Split(s, "/")
	if len(parts) != 3 {
		return time.Time{}
	}
	day, _ := strconv.Atoi(parts[0])
	month, _ := strconv.Atoi(parts[1])
	year, _ := strconv.Atoi(parts[2])
	if year < 100 {
		year += 2500
	}
	if year > 2500 {
		year -= 543
	}
	return time.Date(year, time.Month(month), day, 0, 0, 0, 0, time.UTC)
}
