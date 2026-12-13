import { Routes, Route } from 'react-router-dom'
import { SalesHomePage } from '@/features/sales'
import { SiteDetailPage } from '@/features/sites/pages/SiteDetailPage'
import { MyStatsPage } from '@/features/sites/pages/MyStatsPage'
import { NewReportPage, SuccessPage } from '@/features/report-new'
import { UpdateSitePage } from '@/features/sites/pages/UpdateSitePage'
import { EditSitePage } from '@/features/sites/pages/EditSitePage'
import { EveningSummaryPage } from '@/features/checkin'

export function SalesRoutes() {
  return (
    <Routes>
      <Route path="/" element={<SalesHomePage />} />
      <Route path="/new" element={<NewReportPage />} />
      <Route path="/success" element={<SuccessPage />} />
      <Route path="/sites/:code" element={<SiteDetailPage />} />
      <Route path="/sites/:code/edit" element={<EditSitePage />} />
      <Route path="/sites/:code/update" element={<UpdateSitePage />} />
      <Route path="/my-stats" element={<MyStatsPage />} />
      <Route path="/evening-summary" element={<EveningSummaryPage />} />
    </Routes>
  )
}
