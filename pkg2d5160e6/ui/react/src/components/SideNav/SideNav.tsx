import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { navItems } from '@/config/navigation';

interface SideNavProps {
  /** Whether the mobile drawer is currently open. Ignored at `md:` and up, where the nav is always visible. */
  mobileOpen: boolean;
  /** Called when the drawer should close — backdrop click, close button, or a nav link was followed. */
  onRequestClose: () => void;
}

export function SideNav({ mobileOpen, onRequestClose }: SideNavProps) {
  return (
    <>
      {/* Backdrop — mobile only, closes the drawer on click */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onRequestClose}
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      )}

      <nav
        className={cn(
          'flex flex-col h-full w-64 md:w-56 shrink-0 border-r border-border bg-card',
          'fixed inset-y-0 left-0 z-50 transition-transform duration-200 md:static md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between gap-2.5 px-4 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm shrink-0">
              LW
            </div>
            <span className="font-semibold text-foreground text-sm tracking-tight">LeaseWise</span>
          </div>
          <button
            type="button"
            onClick={onRequestClose}
            className="p-1 rounded-xs text-muted-foreground hover:text-foreground hover:bg-muted md:hidden"
            aria-label="Close navigation menu"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Nav Items */}
        <div className="flex-1 overflow-y-auto py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                onClick={onRequestClose}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-3 px-4 py-2.5 mx-2 my-0.5 rounded-sm text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[var(--c3-style-basic-bg-selected)] text-foreground'
                      : 'text-muted-foreground hover:bg-[var(--c3-style-basic-bg-hover)] hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 rounded-full bg-primary transition-opacity',
                        isActive ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <Icon className={cn('size-4 shrink-0', isActive && 'text-primary')} />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Legal content is triage, not legal advice.
          </p>
          <a
            href="https://studentlegalservices.umich.edu/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary hover:underline"
          >
            U-M Student Legal Services
          </a>
        </div>
      </nav>
    </>
  );
}
