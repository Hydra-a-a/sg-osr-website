const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = process.cwd();

const layoutPath = path.join(root, 'app', 'layout.js');
const componentPath = path.join(root, 'components', 'SectionNavigationRail.tsx');

const layoutSource = fs.readFileSync(layoutPath, 'utf8');

assert.match(
  layoutSource,
  /SectionNavigationRail/,
  'Expected the root layout to wire in the shared section navigation rail.',
);

assert.ok(
  fs.existsSync(componentPath),
  'Expected a shared SectionNavigationRail component for cross-site wayfinding.',
);

assert.ok(
  fs.existsSync(componentPath),
  'Expected a shared SectionNavigationRail component for cross-site wayfinding.',
);

const componentSource = fs.existsSync(componentPath) ? fs.readFileSync(componentPath, 'utf8') : '';

assert.match(
  componentSource,
  /<section className="border-b border-slate-800\/70 bg-slate-950\/80 text-xs text-slate-400 backdrop-blur">/,
  'Expected every breadcrumb rail to use the shared dark surface.',
);

assert.match(
  componentSource,
  /<ol className="flex min-w-0 flex-wrap items-center justify-center gap-1\.5 gap-y-1 text-xs text-slate-400 md:justify-start">/,
  'Expected breadcrumbs to wrap cleanly across screen sizes.',
);

assert.match(
  componentSource,
  /className="rounded-md px-2 py-1 transition-colors hover:text-amber-400"/,
  'Expected breadcrumb links to use the shared amber hover treatment.',
);

assert.match(
  componentSource,
  /<span aria-current="page" className="font-semibold text-slate-200">/,
  'Expected the current breadcrumb item to retain strong dark-mode contrast.',
);

console.log('Navigation rail wiring and breadcrumb rail are present.');
