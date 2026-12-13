import { useAuthStore } from '@/stores/auth'
import { SalesRoutes } from './SalesRoutes'
import { AdminRoutes } from './AdminRoutes'

export function AppRoutes() {
  const isAdmin = useAuthStore((s) => s.profile?.isAdmin)

  if (isAdmin) return <AdminRoutes />
  return <SalesRoutes />
}
