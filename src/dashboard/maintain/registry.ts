// Every control in the maintainer console. Nothing is listed here unless it is applied somewhere:
//   css:  sets a CSS variable (used by cfg.css), only while the value differs from the default
//   attr: sets a data-yk-* attribute on <html> (used by cfg.css), only while the value differs
//   read: the value is read by a component (text shown on a page or screen)
export type Kind = 'bool' | 'text' | 'long' | 'num' | 'color' | 'sel';

export interface Item {
  k: string;          // setting key, saved in app_settings
  g: string;          // group id
  label: string;
  hint?: string;
  t: Kind;
  d: boolean | string | number;
  min?: number; max?: number; step?: number; unit?: string;
  opts?: { v: string; l: string }[];
  css?: string;       // CSS variable name without the leading --
  attr?: boolean;
  read?: boolean;
  len?: number;       // max text length
  server?: boolean;   // also enforced by the database
}

export interface Group { id: string; label: string; blurb: string }

export const GROUPS: Group[] = [
  { id: 'access', label: 'Maintenance and access', blurb: 'Close the app for everyone, show a message, set when it reopens.' },
  { id: 'login', label: 'Login page', blurb: 'Size, shape, colours and wording of the sign-in card.' },
  { id: 'brand', label: 'Brand and identity', blurb: 'Name, contact details and browser colour.' },
  { id: 'colors', label: 'Colours', blurb: 'Brand colours used across the app.' },
  { id: 'type', label: 'Typography', blurb: 'Fonts, sizes and headings.' },
  { id: 'ui', label: 'Dashboard look', blurb: 'Shape, effects and what the top bar shows.' },
  { id: 'modules', label: 'Modules', blurb: 'Switch whole sections of the dashboard on or off.' },
  { id: 'forum', label: 'Forum', blurb: 'What people can do inside the forum.' },
  { id: 'notices', label: 'Notices and screens', blurb: 'Banner behaviour, maintenance screen and blocked screen.' },
  { id: 'defaults', label: 'Defaults for new devices', blurb: 'Starting choices for a phone that has never opened the app.' },
];

const B = (k: string, g: string, label: string, d: boolean, extra: Partial<Item> = {}): Item => ({ k, g, label, t: 'bool', d, ...extra });
const T = (k: string, g: string, label: string, d: string, extra: Partial<Item> = {}): Item => ({ k, g, label, t: 'text', d, len: 120, read: true, ...extra });
const L = (k: string, g: string, label: string, d: string, extra: Partial<Item> = {}): Item => ({ k, g, label, t: 'long', d, len: 600, read: true, ...extra });
const N = (k: string, g: string, label: string, d: number, min: number, max: number, unit: string, extra: Partial<Item> = {}): Item =>
  ({ k, g, label, t: 'num', d, min, max, unit, step: 1, ...extra });
const C = (k: string, g: string, label: string, d: string, extra: Partial<Item> = {}): Item => ({ k, g, label, t: 'color', d, ...extra });
const S = (k: string, g: string, label: string, d: string, opts: [string, string][], extra: Partial<Item> = {}): Item =>
  ({ k, g, label, t: 'sel', d, opts: opts.map(([v, l]) => ({ v, l })), ...extra });

export const MODULES: { slug: string; label: string }[] = [
  { slug: 'daily-setup', label: 'Daily Setup Center' },
  { slug: 'analysis-perfecta', label: 'Analysis Perfecta' },
  { slug: 'finance', label: 'Finance' },
  { slug: 'forum', label: 'Forum and Communications' },
  { slug: 'trade-journal', label: 'Trade Journal' },
  { slug: 'market-intelligence', label: 'Market Intelligence' },
  { slug: 'news', label: 'Economic News' },
  { slug: 'wake-up', label: 'Wake Up for Trading' },
  { slug: 'analysis-center', label: 'Analysis Center' },
  { slug: 'risk-management', label: 'Risk Management' },
  { slug: 'reports', label: 'Reports' },
  { slug: 'tasks', label: 'Tasks' },
  { slug: 'notifications', label: 'Notifications page' },
];

export const REGISTRY: Item[] = [
  // ---- Maintenance and access -------------------------------------------------
  B('maintenance.on', 'access', 'Maintenance mode', false, { server: true, hint: 'Closes the whole app for everyone except maintainers. Also enforced by the database: nobody can read trading data while it is on.' }),
  T('maintenance.title', 'access', 'Maintenance title', "We'll be right back"),
  L('maintenance.message', 'access', 'Maintenance message', 'Yaks Trading Flow is down for maintenance. Please check again shortly.'),
  T('maintenance.until', 'access', 'Reopens at', '', { len: 40, server: true, hint: 'Date and time. Maintenance ends by itself at this time. Leave empty to stay closed until you switch it off.' }),
  B('maintenance.show_countdown', 'access', 'Show a countdown to the reopening time', true, { read: true }),
  N('access.idle_logout_min', 'access', 'Sign out after being idle', 0, 0, 240, 'min', { read: true, hint: '0 switches this off. Applies to signed-in people on this device.' }),

  // ---- Login page ----------------------------------------------------------
  N('login.width', 'login', 'Card width', 420, 320, 760, 'px', { css: 'yk-login-width', step: 10, hint: 'Larger cards. On a small phone the card never goes wider than the screen.' }),
  N('login.pad', 'login', 'Card inner spacing', 24, 12, 72, 'px', { css: 'yk-login-pad' }),
  N('login.radius', 'login', 'Card corner roundness', 26, 4, 56, 'px', { css: 'yk-login-radius' }),
  N('login.min_height', 'login', 'Card minimum height', 0, 0, 900, 'px', { css: 'yk-login-minh', step: 10, hint: '0 lets the card fit its content.' }),
  C('login.card_bg', 'login', 'Card background', '#1B1D28', { css: 'yk-login-card-bg' }),
  N('login.opacity', 'login', 'Card opacity', 100, 40, 100, '%', { css: 'yk-login-opacity' }),
  C('login.border', 'login', 'Card border colour', '#BFC3CC', { css: 'yk-login-border' }),
  S('login.glow', 'login', 'Card glow', 'default', [['default', 'Standard'], ['none', 'None'], ['crimson', 'Crimson'], ['blue', 'Blue'], ['purple', 'Purple']], { attr: true }),
  N('login.bg_dim', 'login', 'Darken the page behind the card', 0, 0, 80, '%', { css: 'yk-login-dim' }),
  S('login.align', 'login', 'Card position', 'center', [['center', 'Centre'], ['top', 'Near the top']], { attr: true }),
  B('login.show_logo', 'login', 'Show the logo', true, { attr: true }),
  N('login.logo_scale', 'login', 'Logo size', 100, 60, 200, '%', { css: 'yk-login-logo', step: 5 }),
  B('login.show_title', 'login', 'Show the heading', true, { attr: true }),
  T('login.title', 'login', 'Heading text', 'Institutional Access', { len: 60 }),
  N('login.title_size', 'login', 'Heading size', 33, 18, 56, 'px', { css: 'yk-login-title-size' }),
  C('login.title_color', 'login', 'Heading colour', '#FFFFFF', { css: 'yk-login-title-color' }),
  S('login.title_font', 'login', 'Heading font', 'default', [['default', 'Standard'], ['serif', 'Serif'], ['sans', 'Sans'], ['mono', 'Mono']], { attr: true }),
  B('login.show_subtitle', 'login', 'Show the line under the heading', true, { attr: true }),
  T('login.subtitle', 'login', 'Line under the heading', '', { len: 140, hint: 'Leave empty for no extra line.' }),
  N('login.sub_size', 'login', 'Line size', 14, 11, 22, 'px', { css: 'yk-login-sub-size' }),
  C('login.sub_color', 'login', 'Line colour', '#F4F6FB', { css: 'yk-login-sub-color' }),
  T('login.email_label', 'login', 'Email field label', 'Institutional Email', { len: 40 }),
  T('login.password_label', 'login', 'Password field label', 'Security Key / Password', { len: 40 }),
  T('login.button_text', 'login', 'Sign-in button text', 'Sign In Terminal', { len: 30 }),
  T('login.remember_label', 'login', 'Remember checkbox text', 'Remember workstation', { len: 40 }),
  T('login.forgot_label', 'login', 'Forgot password link text', 'Forgot password?', { len: 40 }),
  B('login.show_remember', 'login', 'Show the remember checkbox', true, { attr: true }),
  B('login.show_forgot', 'login', 'Show the forgot password link', true, { attr: true }),
  N('login.gap', 'login', 'Space between fields', 22, 8, 40, 'px', { css: 'yk-login-gap' }),
  N('login.input_height', 'login', 'Field height', 52, 40, 72, 'px', { css: 'yk-login-input-h' }),
  N('login.input_radius', 'login', 'Field corner roundness', 14, 4, 30, 'px', { css: 'yk-login-input-r' }),
  C('login.input_bg', 'login', 'Field background', '#121420', { css: 'yk-login-input-bg' }),
  C('login.label_color', 'login', 'Field label colour', '#E2E6EF', { css: 'yk-login-label' }),
  C('login.link_color', 'login', 'Link colour', '#00E5FF', { css: 'yk-login-link' }),
  N('login.button_height', 'login', 'Button height', 54, 40, 72, 'px', { css: 'yk-login-btn-h' }),
  N('login.button_radius', 'login', 'Button corner roundness', 14, 4, 40, 'px', { css: 'yk-login-btn-r' }),
  C('login.button_color', 'login', 'Button colour', '#C8192E', { css: 'yk-login-btn' }),
  B('login.show_footer', 'login', 'Show the footer line', true, { attr: true }),
  T('login.footer', 'login', 'Footer text', '', { len: 120, hint: 'Leave empty for the standard copyright line.' }),

  // ---- Brand and identity ---------------------------------------------------
  T('brand.name', 'brand', 'App name', 'Yaks Trading Flow', { len: 50, hint: 'Shown in the browser tab and on the maintenance and blocked screens.' }),
  T('brand.tagline', 'brand', 'Tagline', '', { len: 100, hint: 'Shown under the name on the maintenance screen.' }),
  T('brand.support_email', 'brand', 'Support email', '', { len: 80 }),
  T('brand.support_whatsapp', 'brand', 'Support WhatsApp number', '', { len: 20, hint: 'Digits with country code, for example 2348012345678.' }),
  T('brand.copyright', 'brand', 'Copyright name', 'Yaks Trading Flow', { len: 60 }),
  C('brand.theme_color', 'brand', 'Browser bar colour', '#17171D', { hint: 'The colour of the phone browser bar.' }),

  // ---- Colours ---------------------------------------------------------------
  C('c.primary', 'colors', 'Primary (crimson)', '#C8192E', { css: 'yk-c-primary' }),
  C('c.accent', 'colors', 'Accent (electric blue)', '#00E5FF', { css: 'yk-c-accent' }),
  C('c.purple', 'colors', 'Purple', '#7544A8', { css: 'yk-c-purple' }),
  C('c.silver', 'colors', 'Silver', '#BFC3CC', { css: 'yk-c-silver' }),
  C('c.bg', 'colors', 'Deep background', '#0D0E13', { css: 'yk-c-bg' }),
  C('c.success', 'colors', 'Success green', '#00E676', { css: 'yk-c-success' }),
  C('c.error', 'colors', 'Error red', '#FF4D5E', { css: 'yk-c-error' }),

  // ---- Typography ------------------------------------------------------------
  N('font.scale', 'type', 'Text size on the sign-in and system screens', 100, 85, 130, '%', { css: 'yk-font-scale', step: 5, hint: 'Scales text sized in rem. Dashboard text is sized in pixels and is not affected.' }),
  S('font.body', 'type', 'Body font', 'default', [['default', 'Standard'], ['serif', 'Serif'], ['mono', 'Mono'], ['system', 'System']], { attr: true }),
  S('font.heading', 'type', 'Heading font', 'default', [['default', 'Standard'], ['serif', 'Serif'], ['sans', 'Sans'], ['mono', 'Mono']], { attr: true }),
  S('font.heading_weight', 'type', 'Heading weight', 'default', [['default', 'Standard'], ['600', 'Semi-bold'], ['700', 'Bold'], ['800', 'Extra bold']], { attr: true }),
  N('font.heading_tracking', 'type', 'Heading letter spacing', 0, -2, 8, 'px', { css: 'yk-font-track', step: 1 }),

  // ---- Dashboard look --------------------------------------------------------
  N('ui.radius', 'ui', 'Dashboard corner roundness', 20, 6, 32, 'px', { css: 'yk-ui-radius' }),
  N('ui.sidebar_width', 'ui', 'Sidebar width', 264, 200, 360, 'px', { css: 'yk-ui-side', step: 4, hint: 'Desktop and tablet.' }),
  B('ui.wide_pages', 'ui', 'Use wider pages on large screens', false, { attr: true }),
  B('ui.blur', 'ui', 'Frosted glass effects', true, { attr: true, hint: 'Switch off on slow phones to make scrolling smoother.' }),
  B('ui.animations', 'ui', 'Animations and transitions', true, { attr: true }),
  B('ui.shadows', 'ui', 'Card shadows', true, { attr: true }),
  B('ui.focus_ring', 'ui', 'Strong keyboard focus outline', false, { attr: true }),
  B('ui.smooth_scroll', 'ui', 'Smooth scrolling', false, { attr: true }),
  B('ui.show_top_title', 'ui', 'Show the page title in the top bar', true, { attr: true }),
  B('ui.show_new_setup', 'ui', 'Show the New setup button', true, { attr: true }),
  B('ui.show_bell', 'ui', 'Show the notification bell', true, { attr: true }),
  B('ui.show_footer', 'ui', 'Show the dashboard footer', true, { attr: true }),

  // ---- Modules ---------------------------------------------------------------
  ...MODULES.map((m) => B('mod.' + m.slug, 'modules', m.label, true, { hint: 'Hides it from the menu and closes its page.' })),
  L('mod.message', 'modules', 'Message on a closed module', 'This section is switched off for now.', { len: 200 }),

  // ---- Forum -----------------------------------------------------------------
  B('forum.voice', 'forum', 'Voice notes (record button)', true, { attr: true }),
  B('forum.attach', 'forum', 'Attachments (paper clip)', true, { attr: true }),
  B('forum.reactions', 'forum', 'Reactions on messages', true, { attr: true }),

  // ---- Notices and screens ----------------------------------------------------
  B('banner.enabled', 'notices', 'Show announcements', true, { read: true }),
  S('banner.position', 'notices', 'Announcement position', 'top', [['top', 'Top of the page'], ['bottom', 'Floating, bottom']], { read: true }),
  B('banner.dismissible', 'notices', 'People can dismiss an announcement', true, { read: true }),
  B('maintenance.show_logo', 'notices', 'Maintenance screen: show the logo', true, { read: true }),
  B('maintenance.show_support', 'notices', 'Maintenance screen: show support contacts', true, { read: true }),
  B('maintenance.show_maint_link', 'notices', 'Maintenance screen: show the maintainer sign-in link', true, { read: true }),
  C('maintenance.bg', 'notices', 'Maintenance screen background', '#0D0E13', { read: true }),
  C('maintenance.accent', 'notices', 'Maintenance screen accent', '#C8192E', { read: true }),
  T('blocked.title', 'notices', 'Blocked screen title', 'Access suspended'),
  L('blocked.message', 'notices', 'Blocked screen message', 'Your access has been suspended. Please contact support.'),

  // ---- Defaults for new devices ----------------------------------------------
  S('default.theme', 'defaults', 'Theme', 'light', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Follow the phone']], { read: true }),
  S('default.density', 'defaults', 'Density', 'comfortable', [['comfortable', 'Comfortable'], ['compact', 'Compact']], { read: true }),
  S('default.motion', 'defaults', 'Motion', 'full', [['full', 'Full'], ['reduced', 'Reduced']], { read: true }),
];

export const BY_KEY: Record<string, Item> = Object.fromEntries(REGISTRY.map((i) => [i.k, i]));
export const slugOf = (k: string): string => k.replace(/[._]/g, '-');
export const defaults = (): Record<string, boolean | string | number> => Object.fromEntries(REGISTRY.map((i) => [i.k, i.d]));

export const PRESETS: { id: string; label: string; note: string; values: Record<string, boolean | string | number> }[] = [
  { id: 'standard', label: 'Standard', note: 'The original look.', values: {} },
  { id: 'wide', label: 'Large login card', note: 'A bigger, roomier sign-in card.', values: { 'login.width': 560, 'login.pad': 40, 'login.input_height': 58, 'login.button_height': 60, 'login.logo_scale': 130, 'login.title_size': 38 } },
  { id: 'compact', label: 'Compact login card', note: 'A small, tight card.', values: { 'login.width': 360, 'login.pad': 18, 'login.input_height': 46, 'login.button_height': 48, 'login.logo_scale': 80, 'login.title_size': 26 } },
  { id: 'midnight', label: 'Midnight blue', note: 'Blue accent, deep background.', values: { 'c.primary': '#2F6BFF', 'c.accent': '#5CE1FF', 'c.purple': '#5B6CFF', 'c.bg': '#070A14', 'login.button_color': '#2F6BFF', 'login.glow': 'blue' } },
  { id: 'emerald', label: 'Emerald', note: 'Green primary colour.', values: { 'c.primary': '#12A150', 'c.accent': '#5EF2B0', 'c.purple': '#2D7A5E', 'login.button_color': '#12A150', 'login.glow': 'none' } },
  { id: 'fast', label: 'Fast phone mode', note: 'No glass, shadows or animation.', values: { 'ui.blur': false, 'ui.animations': false, 'ui.shadows': false } },
];
// yk-eof
