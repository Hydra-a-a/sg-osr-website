const fs = require('fs');
const path = require('path');

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, '..', relativePath), 'utf8');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const prisma = read('prisma/schema.prisma');
const migration = read('prisma/migrations/20260905000000_commute_live_feed/migration.sql');
const schema = read('schemas/commute-live.ts');
const service = read('lib/commute-live.ts');
const publicRoute = read('app/api/hub/commute/live/route.ts');
const confirmRoute = read('app/api/hub/commute/live/confirm/route.ts');
const adminRoute = read('app/api/admin/commute-live/route.ts');
const feed = read('components/commute/CommuteLiveFeed.tsx');
const adminPanel = read('components/admin/CommuteLiveAdminPanel.tsx');
const mapPanel = read('components/commute/CommuteMapPanel.tsx');
const provider = read('lib/commute-providers.ts');

assert(prisma.includes('model CommuteAlert {'), 'Prisma should store commute alerts.');
assert(prisma.includes('model CommuteAlertConfirmation {'), 'Prisma should store independent confirmations.');
assert(prisma.includes('@@unique([alertId, confirmerEmail])'), 'A student should confirm an alert only once.');
assert(migration.includes('CREATE TABLE "CommuteAlert"'), 'A deployable migration should create the live-feed table.');

assert(schema.includes("privateNote: z.string().trim().max(300)"), 'Private officer notes should be length-limited.');
assert(schema.includes("'dotrmrt3.gov.ph'") && schema.includes("'mmda.gov.ph'"), 'Official links should use an allowlist.');
const publicType = schema.slice(schema.indexOf('export type PublicCommuteAlert'));
assert(!publicType.includes('reporterEmail'), 'Public alert responses must not expose reporter identity.');
assert(!publicType.includes('privateNote'), 'Public alert responses must not expose officer-only notes.');

assert(service.includes("status: 'ACTIVE', expiresAt: { gt: new Date() }"), 'Public reads should omit resolved and expired updates.');
assert(service.includes('COMMUTE_ALERT_EXPIRY_MINUTES[input.kind]'), 'Student updates should expire by condition.');
assert(service.includes("'SELF_CONFIRMATION'"), 'Students should not confirm their own reports.');
assert(service.includes('const windows = [7, 30, 90]'), 'Officer ROI should include 7, 30, and 90 day windows.');

assert(publicRoute.includes("email.endsWith('@rtu.edu.ph')"), 'Student reports should require an RTU account.');
assert(publicRoute.includes('requireSameOriginRequest(request)'), 'Student reports should enforce same-origin writes.');
assert(publicRoute.includes('public, max-age=15, s-maxage=30'), 'Public feed reads should use a short shared cache.');
assert(confirmRoute.includes('checkRateLimit') && confirmRoute.includes('requireSameOriginRequest(request)'), 'Confirmations should be rate-limited and same-origin.');
assert(adminRoute.includes('requireActiveDatabaseOfficer'), 'Officer actions should use the database-backed officer guard.');

assert(feed.includes("refreshInterval: refreshMs"), 'The client should poll without a socket service.');
assert(feed.includes("commute_live_feed_v1"), 'The last public feed should be available during intermittent connectivity.');
assert(feed.includes('saveData') && feed.includes('180_000'), 'Data-saver connections should poll less often.');
assert(adminPanel.includes('studentReports + metric.confirmations'), 'Officer UI should show student action ROI.');

assert(mapPanel.includes("'https://tiles.openfreemap.org/styles/liberty'"), 'MapLibre should default to OpenFreeMap.');
assert(mapPanel.includes("'View map'"), 'The route map should load only after an explicit tap.');
assert(mapPanel.includes('maxZoom: 16'), 'The map should enforce the agreed zoom ceiling.');
assert(!mapPanel.includes('tile.openstreetmap.org'), 'The production fallback should not use the public OSM tile endpoint directly.');
assert(mapPanel.includes('setDOMContent'), 'Map popups should render labels as text, not HTML.');

assert(!provider.includes('@googlemaps/google-maps-services-js'), 'The zero-cost baseline should not call the paid Google Directions client.');
assert(!provider.includes('GOOGLE_MAPS_API_KEY'), 'The zero-cost baseline should not require a Google API key.');
assert(provider.includes("COMMUTE_GEOCODING_ENABLED === 'true'"), 'External geocoding should be explicit opt-in.');

console.log('test-commute-live-feed: PASS');
