import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '@/lib/api-client'
import { AUTH_ROUTES } from '@/constants/api-routes'
import { useAuthStore } from '@/stores/auth'

export function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await apiClient.post<{
        data: { token: string; user: { id: string; email: string; displayName: string; role: string } }
      }>(AUTH_ROUTES.LOGIN, { email, password })

      setAuth(res.data.data.token, res.data.data.user)
      navigate('/')
    } catch {
      setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* ซ้าย — กรมท่า + โลโก้ + เส้น grid */}
      <div
        className="hidden lg:flex lg:w-1/2 bg-primary flex-col justify-between p-12 text-primary-foreground relative overflow-hidden"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, rgba(255,255,255,.04) 0px, rgba(255,255,255,.04) 1px, transparent 1px, transparent 60px)`,
          backgroundSize: '60px 100%',
        }}
      >
        <div className="flex items-center gap-3">
          <img src="/logo-upsteel.jpg" alt="UP Steel" className="size-10 rounded-lg object-cover" />
          <span className="text-sm font-bold tracking-wide">UP STEEL SALES TEAM</span>
        </div>

        <div>
          <h1 className="text-4xl font-bold leading-tight">
            UP STEEL<br />
            <span className="text-[#EA580C]">SALES TEAM</span>
          </h1>
          <p className="mt-4 text-primary-foreground/70 leading-relaxed max-w-md">
            ติดตามทุกหน้างาน ผลงานเซลล์ และการวิ่งงานรายวัน จากรายงานที่เซลล์ส่งผ่าน LINE
          </p>
        </div>

        <p className="text-sm text-primary-foreground/40">
          สำหรับเจ้าหน้าที่สำนักงานเท่านั้น
        </p>
      </div>

      {/* ขวา — ฟอร์ม */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <img src="/logo-upsteel.jpg" alt="UP Steel" className="size-10 rounded-lg object-cover" />
            <span className="text-sm font-bold">UP STEEL SALES TEAM</span>
          </div>

          <div>
            <h2 className="text-2xl font-bold">เข้าสู่ระบบ</h2>
            <p className="text-sm text-muted-foreground mt-1">
              ใช้อีเมลและรหัสผ่านที่แอดมินสร้างให้
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="email">อีเมล</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full h-11 rounded-lg border border-input bg-background px-3 text-sm"
                placeholder="name@upsteel.co.th"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium" htmlFor="password">รหัสผ่าน</label>
                <span className="text-xs text-muted-foreground">ลืมรหัส? ติดต่อแอดมิน</span>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full h-11 rounded-lg border border-input bg-background px-3 pr-10 text-sm"
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2.5 text-sm text-destructive font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
