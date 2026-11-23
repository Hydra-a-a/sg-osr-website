const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = process.cwd();
const files = [
  path.join(root, 'app', 'services', 'track', 'page.tsx'),
  path.join(root, 'components', 'track', 'TrackEntryRail.tsx'),
  path.join(root, 'components', 'track', 'TrackCaseSummary.tsx'),
  path.join(root, 'components', 'track', 'TrackProgressPanel.tsx'),
  path.join(root, 'components', 'track', 'TrackCaseDetails.tsx'),
  path.join(root, 'components', 'track', 'TrackRedactedShell.tsx'),
  path.join(root, 'components', 'track', 'TrackActionWorkspace.tsx'),
  path.join(root, 'components', 'track', 'TrackStatusBadge.tsx'),
];

const source = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');

assert.match(source, /bg-\[linear-gradient\(145deg,rgba\(12,22,36/, 'Expected track theme refresh to use the shared dark service surface.');
assert.match(source, /bg-\[linear-gradient\(145deg,#102845/, 'Expected track page to use the shared dark service background.');
assert.match(source, /text-white|text-slate-100/, 'Expected readable light typography in the dark track UI.');
assert.match(source, /border-white\/10/, 'Expected softened shared borders in the refreshed track UI.');

console.log('Track theme refresh uses the shared dark service surface and typography.');
