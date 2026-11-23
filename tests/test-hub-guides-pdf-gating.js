const { assert, assertContainsOneOf, read } = require('./_security-baseline-helpers');

const source = read('app/api/hub/guides/preview/[fileId]/route.ts');
const content = read('lib/admin-content.ts');
const drive = read('lib/google-drive.ts');
const publicSource = read('lib/public-content-source.ts');
const hubClient = read('components/hub/HubClient.tsx');
assertContainsOneOf(
  source,
  [/preview/i, /fileId/i, /cache|auth|access/i],
  'hub guide preview route should include gated preview handling.'
);
assert(source.includes('getHubGuidesFolderId') && drive.includes('expectedParentId'), 'hub guide preview should restrict Drive files to the configured Hub Guides folder before media is streamed.');
assert(source.includes("download') === '1'") && source.includes('Content-Disposition'), 'hub guide preview should support a safe download response.');
assert(content.includes('HUB_GUIDE_PDF_MAX_BYTES') && content.includes('validateManagedPdfFile(file)') && read('lib/managed-pdf.ts').includes("toString('ascii') !== '%PDF-'"), 'Hub Guide uploads should share managed PDF size and signature validation.');
assert(content.includes('trashManagedHubGuidePdf(uploaded.fileId)') && content.includes('previousHubGuideFileId'), 'Hub Guide staging should compensate failed writes and retire replaced managed files.');
assert(drive.includes('uploadHubGuidePdfToDrive') && drive.includes('GOOGLE_DRIVE_HUB_GUIDES_FOLDER_ID'), 'Hub Guide uploads should use the dedicated Drive folder setting.');
assert(publicSource.includes('download=1') || publicSource.includes("downloadParams.set('download', '1')"), 'managed Hub Guides should use the same-origin preview and download routes.');
assert(!hubClient.includes('Priority References') && !hubClient.includes('selectFeaturedGuides'), 'the Hub should use one document library instead of priority-guide selection.');
assert(hubClient.includes('HUB_GUIDE_CATEGORIES') && hubClient.includes('guideSearch') && hubClient.includes('guideCategory') && hubClient.includes('filteredGuides'), 'the document library should support controlled category filters and search.');
assert(hubClient.includes('appearance-none') && hubClient.includes('[color-scheme:dark]') && hubClient.includes('ChevronDown'), 'the category filter should use a readable native dropdown with a positioned chevron.');
assert(!hubClient.includes('Current preview') && !hubClient.includes('PDF-only gating active') && !hubClient.includes('Available Guides'), 'the document library should avoid redundant preview and list labels.');

console.log('test-hub-guides-pdf-gating: PASS');
