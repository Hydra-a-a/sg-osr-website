const assert = require('assert');
const fs = require('fs');
const path = require('path');

const page = fs.readFileSync(path.join(process.cwd(), 'app', 'hub', 'lost-found', 'page.tsx'), 'utf8');

assert(!page.includes('ArrowLeft'), 'Lost & Found should not retain a redundant circular back control.');
assert(!page.includes('Student service'), 'Lost & Found should not retain a decorative service eyebrow.');
assert(page.includes('Browse verified Civil Security Office listings or submit a lost/found report.'), 'Lost & Found should retain its concise operational subtitle.');
assert(page.includes('hub-lost-found-title') && page.includes('clamp(1.75rem, 2vw, 2rem)'), 'Lost & Found title should resist the global display-heading override.');
assert(page.includes('hub-submit-heading') && page.includes('font-size: 1.125rem'), 'Sidebar heading should remain compact and single-line at desktop width.');
assert(page.includes('grid items-start gap-5'), 'The master-detail grid should allow the bulletin card to hug its content.');
assert(page.includes('hub-panel h-fit min-w-0'), 'The bulletin card should be self-sizing.');
assert(!page.includes('Public reports'), 'The bulletin tabs should be the primary header without a duplicate title.');
assert(page.includes('flex flex-col items-center justify-center gap-2 py-12'), 'The empty state should use moderate, centered spacing.');
assert(page.includes('Upload photos') && page.includes('className="sr-only"'), 'Photo uploads should use a styled compact control over the raw browser file input.');
assert(page.includes('Reports are reviewed by CSO before publishing. Drafts auto-save locally.'), 'The compact draft and review note should remain in the form footer.');
assert(page.includes('function HubSelect') && page.includes('role="listbox"') && page.includes('aria-selected={isSelected}'), 'Dropdowns should use accessible custom listboxes instead of browser-default option menus.');
assert(page.includes('bg-amber-400 text-slate-950') && page.includes('hover:bg-amber-400/15'), 'Dropdown options should use the Hub navy/gold palette.');
assert((page.match(/Privacy and moderation/g) || []).length === 1, 'Privacy guidance should be unified in the wider bulletin placard.');
assert(!page.includes('grievance-privacy-note'), 'The legacy standalone privacy card should be removed.');

console.log('Hub Lost & Found compact-layout guardrails are present.');
