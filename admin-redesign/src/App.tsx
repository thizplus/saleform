import { HashRouter, Route, Routes } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppLayout } from '@/components/layout/AppLayout'
import { FiltersProvider } from '@/lib/filters'
import { OverviewPage } from '@/features/overview/OverviewPage'
import { PerformancePage } from '@/features/performance/PerformancePage'
import { RepDetailPage } from '@/features/performance/RepDetailPage'
import { AreasPage } from '@/features/areas/AreasPage'
import { LostPage } from '@/features/lost/LostPage'
import { SitesPage } from '@/features/sites/SitesPage'
import { FollowUpsPage } from '@/features/followups/FollowUpsPage'
import { RepsPage } from '@/features/reps/RepsPage'

/** HashRouter เพื่อให้เปิดเป็นไฟล์เดียว/พรีวิวได้ — ในโปรเจกต์จริงใช้ BrowserRouter ตามเดิม */
export default function App() {
  return (
    <TooltipProvider delay={150}>
      <FiltersProvider>
        <HashRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="performance" element={<PerformancePage />} />
              <Route path="performance/:repId" element={<RepDetailPage />} />
              <Route path="areas" element={<AreasPage />} />
              <Route path="lost" element={<LostPage />} />
              <Route path="sites" element={<SitesPage />} />
              <Route path="follow-ups" element={<FollowUpsPage />} />
              <Route path="reps" element={<RepsPage />} />
              <Route path="*" element={<OverviewPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </FiltersProvider>
    </TooltipProvider>
  )
}
