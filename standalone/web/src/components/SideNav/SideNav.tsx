import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { navItems } from '@/config/navigation';

export function SideNav() {
  return (
    <nav className="flex flex-col h-full w-56 shrink-0 border-r border-border bg-card">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-4 border-b border-border">
        <div className="size-8 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm shrink-0">
          LW
        </div>
        <span className="font-semibold text-foreground text-sm tracking-tight">LeaseWise</span>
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
  );
}
