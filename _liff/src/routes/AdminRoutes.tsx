import { Routes, Route } from 'react-router-dom'
import { AdminHomePage } from '@/features/admin-liff'
import { AdminSiteDetailPage } from '@/features/admin-liff/pages/AdminSiteDetailPage'
import { EditSitePage } from '@/features/sites/pages/EditSitePage'
import { UpdateSitePage } from '@/features/sites/pages/UpdateSitePage'

/** Admin LIFF routes — ไม่มี /new, /my-stats, /evening-summary */
export function AdminRoutes() {
  return (
    <Routes>
      <Route path="/" element={<AdminHomePage />} />
      <Route path="/sites/:code" element={<AdminSiteDetailPage />} />
      <Route path="/sites/:code/edit" element={<EditSitePage />} />
      <Route path="/sites/:code/update" element={<UpdateSitePage />} />
    </Routes>
  )
}
