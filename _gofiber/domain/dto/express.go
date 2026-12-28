package dto

type ExpressResponse struct {
	ID            string `json:"id"`
	Name          string `json:"name"`
	IsActive      bool   `json:"isActive"`
	StorePrefix   string `json:"storePrefix"`
	SpecialPrefix string `json:"specialPrefix"`
	BillCount     int    `json:"billCount"`
	LastBillDate  string `json:"lastBillDate"` // YYYY-MM-DD, ว่าง = ยังไม่มีบิล
}

type CreateExpressRequest struct {
	Name          string  `json:"name"`
	StorePrefix   *string `json:"storePrefix"`
	SpecialPrefix *string `json:"specialPrefix"`
}

type UpdateExpressRequest struct {
	Name          *string `json:"name"`
	IsActive      *bool   `json:"isActive"`
	StorePrefix   *string `json:"storePrefix"`
	SpecialPrefix *string `json:"specialPrefix"`
}
