import { Home, Search, FileText, MapPin, Settings, Network } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  description?: string;
}

export const navItems: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    path: '/',
    icon: Home,
    description: 'LeaseWise overview',
  },
  {
    id: 'find-housing',
    label: 'Find Housing',
    path: '/housing',
    icon: Search,
    description: 'Search and compare apartments',
  },
  {
    id: 'check-lease',
    label: 'Check My Lease',
    path: '/lease',
    icon: FileText,
    description: 'Analyze your lease for red flags',
  },
  {
    id: 'plan-commute',
    label: 'Plan My Commute',
    path: '/commute',
    icon: MapPin,
    description: 'Calculate commute times from your schedule',
  },
  {
    id: 'admin',
    label: 'Admin',
    path: '/admin',
    icon: Settings,
    description: 'Data sources, rule library, and observability',
  },
  {
    id: 'architecture',
    label: 'Architecture',
    path: '/architecture',
    icon: Network,
    description: 'Agents, data model, sources, and guardrails at a glance',
  },
];
