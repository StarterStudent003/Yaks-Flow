import {
  LayoutDashboard, CalendarDays, ShieldCheck, Wallet, MessageSquare, BookOpen,
  Globe, Gauge, BarChart3, ListChecks, Bell, Settings,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavSection {
  slug: string;
  label: string;
  short: string;
  icon: LucideIcon;
  purpose: string;
  subs: string[];
}

export const NAV: NavSection[] = [
  { slug: 'overview', label: 'Dashboard Overview', short: 'Overview', icon: LayoutDashboard,
    purpose: 'Your control centre.', subs: [] },
  { slug: 'daily-setup', label: 'Daily Setup Center', short: 'Setup', icon: CalendarDays,
    purpose: 'Prepare, analyse, plan and document each trading day.',
    subs: ['Daily calendar', 'Chart workspace', 'Analysis tools', 'Setup builder', 'Daily confirmation'] },
  { slug: 'analysis-perfecta', label: 'Analysis Perfecta', short: 'Perfecta', icon: ShieldCheck,
    purpose: 'Rule-based validation of proposed trades against your configured rules.',
    subs: ['Import setup', 'Screenshots', 'Validation engine', 'Reports', 'Rule configuration'] },
  { slug: 'finance', label: 'Finance', short: 'Finance', icon: Wallet,
    purpose: 'Internal trading capital and external personal or business money, kept separate.',
    subs: ['Internal (trading capital)', 'External (personal and business)', 'Transactions', 'Statements'] },
  { slug: 'forum', label: 'Forum & Communications', short: 'Forum', icon: MessageSquare,
    purpose: 'Announcements, discussion, messages and permissioned sharing.',
    subs: ['Announcements', 'Discussion forum', 'Messages', 'Moderation', 'Sharing'] },
  { slug: 'trade-journal', label: 'Trade Journal', short: 'Journal', icon: BookOpen,
    purpose: 'Record, search and review every completed trade.',
    subs: ['Trades', 'Screenshots', 'Filters', 'Lessons learned'] },
  { slug: 'market-intelligence', label: 'Market Intelligence', short: 'Market', icon: Globe,
    purpose: 'Economic calendar, sessions and market awareness.',
    subs: ['Economic calendar', 'Trading sessions', 'Market notes'] },
  { slug: 'risk-management', label: 'Risk Management', short: 'Risk', icon: Gauge,
    purpose: 'Position sizing and risk rules.',
    subs: ['Position size calculator', 'Risk rules', 'Exposure'] },
  { slug: 'reports', label: 'Reports & Performance', short: 'Reports', icon: BarChart3,
    purpose: 'Statistics calculated only from your saved trades.',
    subs: ['Performance analytics', 'Equity curve', 'Monthly performance', 'Strategy and pair'] },
  { slug: 'tasks', label: 'Tasks & Trading Discipline', short: 'Tasks', icon: ListChecks,
    purpose: 'Checklists, routines, goals and an explainable discipline score.',
    subs: ['Daily checklist', 'Pre-market routine', 'Goals', 'Habits', 'Discipline score'] },
  { slug: 'notifications', label: 'Notifications', short: 'Alerts', icon: Bell,
    purpose: 'Alerts and activity that need your attention.',
    subs: ['All notifications', 'Event alerts'] },
  { slug: 'settings', label: 'Settings', short: 'Settings', icon: Settings,
    purpose: 'Profile, validation rules, preferences and security.',
    subs: ['Profile', 'Validation rules', 'Preferences', 'Security'] },
];

export function pathFor(slug: string): string {
  return slug === 'overview' ? '/dashboard' : '/dashboard/' + slug;
}
// yk-eof
