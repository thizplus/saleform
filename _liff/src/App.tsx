import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import {
  useBootstrapAuth,
  LoadingPage,
  NotInLinePage,
  RegisterPage,
  PendingPage,
  InactivePage,
} from '@/features/auth'
import { CheckInPage } from '@/features/checkin'
import { AppRoutes } from '@/routes/AppRoutes'
import { useAuthStore } from '@/stores/auth'

export default function App() {
  const { status, retry } = useBootstrapAuth()
  const [checkedIn, setCheckedIn] = useState(false)
  const isAdmin = useAuthStore((s) => s.profile?.isAdmin)

  // Auth states — แสดงหน้าจอตาม status
  if (status === 'loading' || status === 'slow' || status === 'error') {
    return <LoadingPage status={status} onRetry={retry} />
  }
  if (status === 'not-in-line') {
    return <NotInLinePage />
  }
  if (status === 'register') {
    return <RegisterPage onSuccess={retry} />
  }
  if (status === 'pending') {
    return <PendingPage onApproved={retry} />
  }
  if (status === 'inactive') {
    return <InactivePage />
  }

  // Check-in gate — Admin ไม่ต้อง check-in
  if (!isAdmin && !checkedIn) {
    return <CheckInPage onDone={() => setCheckedIn(true)} />
  }

  // status === 'ready' + (admin หรือ checked in) → แสดงแอปจริง
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
