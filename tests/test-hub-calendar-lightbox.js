const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const overlays = fs.readFileSync(path.join(root, 'components', 'hub', 'HubOverlays.tsx'), 'utf8');
const hub = fs.readFileSync(path.join(root, 'components', 'hub', 'HubClient.tsx'), 'utf8');

assert(overlays.includes('calendarSurfaceRef'), 'Calendar lightbox should retain a wheel-listener surface ref.');
assert(overlays.includes("addEventListener('wheel', handleNativeWheel, { passive: false })"), 'Calendar wheel zoom should use a non-passive listener.');
assert(overlays.includes('scale(${zoom})'), 'Calendar zoom state should be applied to the rendered image transform.');
assert(overlays.includes('translate(${pan.x}px, ${pan.y}px)'), 'Calendar pan state should be applied to the rendered image transform.');
assert(overlays.includes('quality={78}'), 'Calendar lightbox should use a configured image quality.');
assert(hub.includes('hub-calendar-preview'), 'Hub should render the embedded calendar preview treatment.');
assert(!hub.includes('hub-calendar-card'), 'Hub should not retain the boxed calendar card treatment.');
assert(hub.includes('Open full calendar'), 'Hub should retain an explicit accessible calendar-opening action.');
assert(!hub.includes('hub-calendar-preview-action'), 'Hub should not retain a second floating calendar-opening action.');
assert(!hub.includes('aria-label="Open the full academic calendar"'), 'Calendar image should not retain a duplicate invisible opening control.');
assert(hub.includes('rounded-xl border border-white/10 bg-white/5 p-3'), 'Calendar preview should use a restrained dark frame around the document.');
assert(hub.includes('lg:grid-cols-5'), 'Quick access should keep all five primary actions in one desktop row.');
assert(hub.includes("item.destination === 'section'") && hub.includes('<ArrowDown'), 'Quick actions should distinguish in-page navigation from route navigation.');
assert(hub.includes('Preview PDF'), 'Document library should provide an explicit preview action within its richer placeholder.');
assert(hub.includes('Format') && hub.includes('Category'), 'Document placeholder should show available guide metadata.');
assert(!hub.includes('loading="eager"'), 'Document previews should not force a provider PDF request on initial page load.');
assert(hub.includes("'RTU Student Government Code'"), 'The government code title should use title case in the Hub UI.');
assert(!hub.includes('Load preview'), 'Document library should not retain the manual preview gate.');

console.log('Hub calendar, guide preview, and compact quick-access guardrails are present.');
