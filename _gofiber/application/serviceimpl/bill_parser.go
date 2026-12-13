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
	FullName  string  // เช่น "กฤติมา (ฝน)"
	Nickname  string  // เช่น "ฝน"
	RepCode   string  // เช่น "211"
	Deposit   int64   // satang
	Sales     int64   // ยอดขาย (satang)
	Cost      int64   // ต้นทุน (satang)
	Profit    int64   // กำไร (satang)
	ProfitPct float64 // %กำไร
}

var (
	// วันที่จาก   1 ธ.ค. 2569 ถึง  12 ธ.ค. 2569
	dateRangeRe = regexp.MustCompile(`วันที่จาก\s+(.+?)\s+ถึง\s+(.+?)(?:\s{2,}|$)`)
	// วันที่ : 12/12/69
	reportDateRe = regexp.MustCompile(`วันที่\s*:\s*(\d{1,2}/\d{1,2}/\d{2,4})`)
	// แถว rep: " ชื่อ (ชื่อเล่น) /รหัส    ตัวเลข..."
	repLineRe = regexp.MustCompile(`^\s+(.+?)\s*/(\d+)\s+`)
	// ดึงชื่อเล่นจากวงเล็บ
	nicknameRe = regexp.MustCompile(`\(([^)]+)\)`)
	// แถวรวม
	totalLineRe = regexp.MustCompile(`^รวมทั้งสิ้น`)
)

// ParseBillTXT อ่านไฟล์ TXT จาก Express (Windows-874 encoding)
func ParseBillTXT(reader io.Reader) (*ParsedBill, error) {
	// Decode Windows-874 → UTF-8
	decoder := charmap.Windows874.NewDecoder()
	utf8Reader := transform.NewReader(reader, decoder)

	scanner := bufio.NewScanner(utf8Reader)
	bill := &ParsedBill{}
	var items []ParsedBillItem

	for scanner.Scan() {
		line := scanner.Text()

		// Parse date range
		if m := dateRangeRe.FindStringSubmatch(line); m != nil {
			bill.DateFrom = parseThaiDate(strings.TrimSpace(m[1]))
			bill.DateTo = parseThaiDate(strings.TrimSpace(m[2]))
		}

		// Parse report date
		if m := reportDateRe.FindStringSubmatch(line); m != nil {
			bill.ReportDate = parseShortDate(m[1])
		}

		// Skip separator/header lines
		if strings.HasPrefix(line, "---") || strings.HasPrefix(line, "===") {
			continue
		}
		if strings.Contains(line, "เขตการขาย :") || strings.Contains(line, "พนักงานขาย") {
			continue
		}

		// Parse rep line
		if m := repLineRe.FindStringSubmatch(line); m != nil {
			nameRaw := strings.TrimSpace(m[1])
			code := m[2]

			// ดึงชื่อเล่นจากวงเล็บ
			nickname := ""
			if nm := nicknameRe.FindStringSubmatch(nameRaw); nm != nil {
				nickname = nm[1]
			}

			// ดึงตัวเลข — ส่วนที่เหลือหลัง /code
			numPart := line[repLineRe.FindStringIndex(line)[1]:]
			nums := parseNumbers(numPart)

			if len(nums) >= 7 {
				pct := 0.0
				if len(nums) > 7 {
					pct = nums[7]
				}
				items = append(items, ParsedBillItem{
					FullName:  nameRaw,
					Nickname:  nickname,
					RepCode:   code,
					Deposit:   toSatang(nums[0]),
					Sales:     toSatang(nums[4]), // ยอดขาย*
					Cost:      toSatang(nums[5]),
					Profit:    toSatang(nums[6]),
					ProfitPct: pct,
				})
			}
		}

		// Parse total line
		if totalLineRe.MatchString(line) {
			nums := parseNumbers(line)
			if len(nums) >= 7 {
				bill.TotalSales = toSatang(nums[4])
				bill.TotalCost = toSatang(nums[5])
				bill.TotalProfit = toSatang(nums[6])
				if len(nums) > 7 {
					bill.ProfitPct = nums[7]
				}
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
	// ลบวงเล็บ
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

// parseThaiDate แปลง "1 ธ.ค. 2569" → time.Time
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

// parseShortDate แปลง "12/12/69" → time.Time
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
