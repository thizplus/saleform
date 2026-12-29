const API_BASE = import.meta.env.VITE_API_URL

export const AUTH_ROUTES = {
  LOGIN: `${API_BASE}/admin/auth`,
} as const

export const ADMIN_ROUTES = {
  SITES: `${API_BASE}/admin/sites`,
  SITE_BY_CODE: (code: string) => `${API_BASE}/admin/sites/${code}`,
  REPS: `${API_BASE}/admin/reps`,
  REP_BY_ID: (id: string) => `${API_BASE}/admin/reps/${id}`,
  GROUPS: `${API_BASE}/admin/groups`,
  GROUP_BY_ID: (id: string) => `${API_BASE}/admin/groups/${id}`,
  GROUP_SETTINGS: (id: string) => `${API_BASE}/admin/groups/${id}/settings`,
  GROUPS_REFRESH: `${API_BASE}/admin/groups/refresh`,
  EXPRESS: `${API_BASE}/admin/express`,
  EXPRESS_BY_ID: (id: string) => `${API_BASE}/admin/express/${id}`,
  OPTIONS: `${API_BASE}/admin/options`,
  USERS: `${API_BASE}/admin/users`,
  USER_BY_ID: (id: string) => `${API_BASE}/admin/users/${id}`,
  EXPORT_SITES: `${API_BASE}/admin/export/sites`,
  // Analytics
  ANALYTICS_SUMMARY: `${API_BASE}/admin/analytics/summary`,
  ANALYTICS_BY_REP: `${API_BASE}/admin/analytics/by-rep`,
  ANALYTICS_TREND: `${API_BASE}/admin/analytics/trend`,
  ANALYTICS_BY_AREA: `${API_BASE}/admin/analytics/by-area`,
  ANALYTICS_LOST_REASONS: `${API_BASE}/admin/analytics/lost-reasons`,
  ANALYTICS_ACTIVITY: `${API_BASE}/admin/analytics/activity`,
  ANALYTICS_RECENT: `${API_BASE}/admin/analytics/recent-activity`,
  // Customers (Express master)
  CUSTOMERS: `${API_BASE}/admin/customers`,
  CUSTOMER_BY_ID: (id: string) => `${API_BASE}/admin/customers/${id}`,
  CUSTOMERS_IMPORT: `${API_BASE}/admin/customers/import`,
  CUSTOMERS_IMPORT_PLAN: `${API_BASE}/admin/customers/import/plan`,
  CUSTOMERS_STATS: `${API_BASE}/admin/customers/stats`,
  CUSTOMERS_REP_CODES: `${API_BASE}/admin/customers/rep-codes`,
  // Contacts
  CONTACTS: `${API_BASE}/admin/contacts`,
  CONTACT_BY_ID: (id: string) => `${API_BASE}/admin/contacts/${id}`,
  // Check-ins
  CHECK_INS: `${API_BASE}/admin/check-ins`,
  CHECK_INS_SUMMARY: `${API_BASE}/admin/check-ins/summary`,
  CHECK_INS_REP: (repId: string) => `${API_BASE}/admin/check-ins/summary/${repId}`,
  // Bill summary
  BILL_SUMMARY: `${API_BASE}/admin/bill-summary`,
  BILL_SUMMARY_MONTH_BY_REP: `${API_BASE}/admin/bill-summary/month-by-rep`,
  BILL_SUMMARY_UPLOAD: `${API_BASE}/admin/bill-summary/upload`,
  BILL_SUMMARY_PLAN: `${API_BASE}/admin/bill-summary/upload/plan`,
  BILL_SUMMARY_BY_ID: (id: string) => `${API_BASE}/admin/bill-summary/${id}`,
} as const
