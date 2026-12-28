import axios from 'axios'

/** ข้อความผิดพลาดจาก API ถ้ามี ไม่งั้นใช้ fallback */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const message = err.response?.data?.error?.message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
