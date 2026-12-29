import {
  LayoutDashboard, CalendarDays, ShieldCheck, Wallet, MessageSquare, BookOpen,
  Globe, Gauge, BarChart3, ListChecks, Bell, Settings, Newspaper, AlarmClock, Layers, Mail, FileText, Users, Tv,  SquarePen,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type Tone = 'red' | 'purple' | 'aqua' | 'silver';

export interface NavSection {
  slug: string;
  label: string;
  short: string;
  icon: LucideIcon;
  purpose: string;
  tone: Tone;
  subs: string[];
}

export const NAV: NavSection[] = [
  { slug: 'overview', label: 'Dashboard Overview', short: 'Overview', icon: LayoutDashboard, tone: 'purple',
    purpose: '', subs: [] },
  { slug: 'daily-setup', label: 'Daily Setup Center', short: 'Setup', icon: CalendarDays, tone: 'purple',
    purpose: 'Plan, analyse and document each trading day.',
    subs: ['Daily calendar', 'Chart workspace', 'Analysis tools', 'Setup builder', 'Daily confirmation'] },
  { slug: 'analysis-perfecta', label: 'Analysis Perfecta', short: 'Perfecta', icon: ShieldCheck, tone: 'aqua',
    purpose: 'Rule-based validation of your trades.',
    subs: ['Import setup', 'Screenshots', 'Validation engine', 'Reports', 'Rule configuration'] },
  { slug: 'finance', label: 'Finance', short: 'Finance', icon: Wallet, tone: 'purple',
    purpose: 'Trading capital and personal money, kept separate.',
    subs: ['Internal (trading capital)', 'External (personal and business)', 'Transactions', 'Statements'] },
  { slug: 'forum', label: 'Forum & Communications', short: 'Forum', icon: MessageSquare, tone: 'aqua',
    purpose: 'Announcements, discussion and sharing.',
    subs: ['Announcements', 'Discussion forum', 'Messages', 'Moderation', 'Sharing'] },
  { slug: 'trade-journal', label: 'Trade Journal', short: 'Journal', icon: BookOpen, tone: 'purple',
    purpose: 'Record and review every completed trade.',
    subs: ['Trades', 'Screenshots', 'Filters', 'Lessons learned'] },
  { slug: 'market-intelligence', label: 'Market Intelligence', short: 'Market', icon: Globe, tone: 'aqua',
    purpose: 'Economic calendar and trading sessions.',
    subs: ['Economic calendar', 'Trading sessions', 'Market notes'] },
  { slug: 'news', label: 'Economic News', short: 'News', icon: Newspaper, tone: 'red',
    purpose: 'Every important news release, in plain words, with alarms.',
    subs: ['News', 'Alarms'] },
  { slug: 'live-news', label: 'Live News', short: 'Live', icon: Tv, tone: 'red',
    purpose: 'Watch live news video while the news is released.',
    subs: ['Live video'] },
  { slug: 'wake-up', label: 'Wake Up for Trading', short: 'Wake Up', icon: AlarmClock, tone: 'red',
    purpose: 'Reminders from 2 hours before each trading session until it closes.',
    subs: ['Sessions', 'Alarms'] },
  { slug: 'analysis-center', label: 'Analysis Center', short: 'Center', icon: Layers, tone: 'aqua',
    purpose: 'Chart, drawings, levels, checklist, news and files for each analysis.',
    subs: ['Library', 'Workspace', 'Card'] },
  { slug: 'risk-management', label: 'Risk Management', short: 'Risk', icon: Gauge, tone: 'red',
    purpose: 'Position sizing and risk rules.',
    subs: ['Position size calculator', 'Risk rules', 'Exposure'] },
  { slug: 'reports', label: 'Reports & Performance', short: 'Reports', icon: BarChart3, tone: 'aqua',
    purpose: 'Statistics from your saved trades only.',
    subs: ['Performance analytics', 'Equity curve', 'Monthly performance', 'Strategy and pair'] },
  { slug: 'tasks', label: 'Tasks & Trading Discipline', short: 'Tasks', icon: ListChecks, tone: 'purple',
    purpose: 'Checklists, goals and your discipline score.',
    subs: ['Daily checklist', 'Pre-market routine', 'Goals', 'Habits', 'Discipline score'] },
  { slug: 'notifications', label: 'Notifications', short: 'Alerts', icon: Bell, tone: 'silver',
    purpose: 'Alerts that need your attention.',
    subs: ['All notifications', 'Event alerts'] },
  { slug: 'settings', label: 'Settings', short: 'Settings', icon: Settings, tone: 'silver',
    purpose: 'Profile, rules, preferences and security.',
    subs: ['Profile', 'Validation rules', 'Preferences', 'Security'] },
];

export const CLIENT_NAV: NavSection[] = [
  { slug: 'messages', label: 'Messages', short: 'Messages', icon: Mail, tone: 'aqua', purpose: 'Private chats with staff and other clients.', subs: ['Chats', 'New chat'] },
  { slug: 'shared-reports', label: 'Shared Reports', short: 'Shared', icon: FileText, tone: 'purple', purpose: 'Reports your advisers shared with you.', subs: ['Reports'] },
  { slug: 'posts', label: 'Website Posts', short: 'Posts', icon: SquarePen, tone: 'aqua', purpose: 'Write posts for the public Updates page.', subs: ['Write', 'My posts'] },
  { slug: 'clients', label: 'Clients', short: 'Clients', icon: Users, tone: 'purple', purpose: 'Create and manage client accounts.', subs: ['Accounts', 'Reports'] },
];

/** The sections this person should see. The server still decides what they may do. */
export function navFor(role: string, staff: boolean): NavSection[] {
  const all = [...NAV.slice(0, NAV.length - 1), ...CLIENT_NAV, NAV[NAV.length - 1] as NavSection];
  return all.filter((n) => {
    if (n.slug === 'clients') return staff;
    if (n.slug === 'posts') return staff || role === 'client';
    if (n.slug === 'shared-reports') return role === 'client';
    if (n.slug === 'forum') return role !== 'client';
    return true;
  });
}

export function pathFor(slug: string): string {
  return slug === 'overview' ? '/dashboard' : '/dashboard/' + slug;
}
// yk-eof
