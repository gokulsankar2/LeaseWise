import { Routes, Route } from 'react-router-dom';
import { SideNav } from '@/components/SideNav/SideNav';
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary';
import { HomePage } from '@/pages/Home/HomePage';
import { FindHousingPage } from '@/pages/FindHousing/FindHousingPage';
import { CheckMyLeasePage } from '@/pages/CheckMyLease/CheckMyLeasePage';
import { PlanMyCommutePage } from '@/pages/PlanMyCommute/PlanMyCommutePage';
import { AdminPage } from '@/pages/Admin/AdminPage';
import { ArchitecturePage } from '@/pages/Architecture/ArchitecturePage';

function App() {
  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <SideNav />
      <main className="flex flex-1 min-h-0 min-w-0 flex-col overflow-auto">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/housing" element={<FindHousingPage />} />
            <Route path="/lease" element={<CheckMyLeasePage />} />
            <Route path="/commute" element={<PlanMyCommutePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/architecture" element={<ArchitecturePage />} />
          </Routes>
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default App;
