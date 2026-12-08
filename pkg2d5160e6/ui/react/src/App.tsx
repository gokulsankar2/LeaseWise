import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { SideNav } from '@/components/SideNav/SideNav';
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary';
import { HomePage } from '@/pages/Home/HomePage';
import { FindHousingPage } from '@/pages/FindHousing/FindHousingPage';
import { CheckMyLeasePage } from '@/pages/CheckMyLease/CheckMyLeasePage';
import { PlanMyCommutePage } from '@/pages/PlanMyCommute/PlanMyCommutePage';
import { AdminPage } from '@/pages/Admin/AdminPage';
import { ArchitecturePage } from '@/pages/Architecture/ArchitecturePage';

function App() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <SideNav mobileOpen={mobileNavOpen} onRequestClose={() => setMobileNavOpen(false)} />
      <div className="flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden">
        {/* Compact top bar — mobile only (md: and up uses the always-visible SideNav instead) */}
        <div className="flex md:hidden items-center gap-3 px-4 py-3 border-b border-border bg-card shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="p-1.5 rounded-xs text-foreground hover:bg-muted"
            aria-label="Open navigation menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="size-7 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold text-xs shrink-0">
            LW
          </div>
          <span className="font-semibold text-foreground text-sm tracking-tight">LeaseWise</span>
        </div>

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
    </div>
  );
}

export default App;
