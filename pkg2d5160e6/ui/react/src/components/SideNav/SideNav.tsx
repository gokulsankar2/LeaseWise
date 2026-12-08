import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { navItems } from '@/config/navigation';

export function SideNav() {
  return (
    <nav className="flex flex-col h-full w-56 shrink-0 border-r border-border bg-card">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-4 border-b border-border">
        <div className="size-7 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
          LW
        </div>
        <span className="font-semibold text-foreground text-sm">LeaseWise</span>
      </div>

      {/* Nav Items */}
      <div className="flex-1 overflow-y-auto py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-2.5 mx-2 my-0.5 rounded-sm text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )
              }
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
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
