const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { Readable } = require('node:stream');

function load(file, mocks = {}) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const compiled = { exports: {} };
    vm.runInNewContext(js, { module: compiled, exports: compiled.exports, require: name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), Date, Buffer, File, Response, Request, process: { env: { GOOGLE_DRIVE_TRANSPARENCY_FOLDER_ID: 'synthetic-folder' } }, console });
    return compiled.exports;
}
class ApiError extends Error { constructor(statusCode, code, message) { super(message); this.code = code; this.statusCode = statusCode; } }
const schema = load('schemas/transparency.ts');
const common = { 'server-only': {}, '@/lib/api-errors': { ApiError }, '@/schemas/transparency': schema };
const metadata = { title: 'Synthetic annual financial report', academicYearStart: 2026, periodKind: 'ANNUAL', periodNumber: null, periodStart: '2026-08-01', periodEnd: '2027-07-31', asOfDate: '2027-07-31', notes: '', correctionReason: '' };
const amount = value => ({ toFixed: () => value });
const line = { id: 'line-1', projectTitle: 'Synthetic support', projectCode: '', category: 'Assistance', publicNote: '', allocated: amount('100.00'), spent: amount('40.00') };
const base = () => ({ ...metadata, id: 'report-1', slug: 'synthetic-report', organizationName: 'Supreme Student Council', periodStart: new Date(metadata.periodStart), periodEnd: new Date(metadata.periodEnd), asOfDate: new Date(metadata.asOfDate), version: 1, status: 'DRAFT', pdfFileId: 'synthetic-pdf', pdfFolderId: 'synthetic-folder', pdfSizeBytes: 8, pdfFileName: 'synthetic.pdf', pdfResourceKey: null, preparerEmail: null, publishedAt: null, predecessorId: null, predecessor: null, corrections: [], lines: [line], supersededAt: null });
let rows, active, invalidations, conflictId, reads, providerCalls, deleted, session, feedbackRows, lastFeedbackQuery, sameOrigin, stagedPdfAvailable, missingTransparencyTable;
function matches(row, where) { return Object.entries(where).every(([key, value]) => value && typeof value === 'object' && 'in' in value ? value.in.includes(row[key]) : row[key] === value); }
const db = {
    authorizedUser: { findUnique: async ({ where }) => active.has(where.email) ? { active: true } : null },
    transparencyReport: {
        findUnique: async ({ where }) => { reads++; return rows.get(where.id) || null; },
        findUniqueOrThrow: async ({ where }) => rows.get(where.id),
        findFirst: async ({ where }) => { reads++; return [...rows.values()].find(row => matches(row, where)) || null; },
        findMany: async ({ where }) => { if (missingTransparencyTable) throw { code: 'P2021' }; return [...rows.values()].filter(row => matches(row, where)); },
        updateMany: async ({ where, data }) => {
            const row = rows.get(where.id);
            if (where.id === conflictId || !row || !matches(row, where)) return { count: 0 };
            rows.set(row.id, { ...row, ...data, version: data.version?.increment ? row.version + data.version.increment : row.version });
            return { count: 1 };
        },
    },
    transparencyBudgetLine: { deleteMany: async () => {}, createMany: async () => {}, findFirst: async ({ where }) => [...rows.values()].flatMap(row => row.lines.map(item => ({ ...item, reportId: row.id }))).find(item => matches(item, where)) },
    transparencyFeedback: {
        create: async ({ data }) => { const result = { id: 'feedback-new', ...data, response: null, status: 'OPEN' }; feedbackRows.push(result); return result; },
        findMany: async args => { lastFeedbackQuery = args; return feedbackRows.filter(item => matches(item, args.where)); },
    },
    async $transaction(callback) {
        const before = new Map(rows);
        try { return await callback(db); } catch (error) { rows = before; throw error; }
    },
};
const service = load('lib/transparency.ts', { ...common, '@/lib/prisma': { prisma: db }, '@/lib/admin-access': { isActiveOfficer: actor => actor.active }, '@/lib/google-drive': { getDrivePdfStreamById: async () => stagedPdfAvailable ? { stream: Readable.from(Buffer.from('%PDF-1.7')) } : null }, 'next/cache': { unstable_cache: fn => fn, revalidateTag: tag => invalidations.push(tag) } });
function reset() { rows = new Map([['report-1', base()]]); active = new Set(['preparer@rtu.edu.ph', 'publisher@rtu.edu.ph']); invalidations = []; conflictId = null; reads = 0; providerCalls = 0; deleted = []; session = { user: { email: 'student@rtu.edu.ph', name: 'Synthetic student' } }; feedbackRows = []; sameOrigin = true; stagedPdfAvailable = true; missingTransparencyTable = false; }
const rejects = (promise, code) => assert.rejects(promise, error => error.code === code);
const action = (name, extra = {}, email = 'preparer@rtu.edu.ph') => service.changeTransparencyReport({ id: 'report-1', version: rows.get('report-1').version, action: name, ...extra }, email);
const plain = value => JSON.parse(JSON.stringify(value));

async function run() {
    assert(schema.periodSchema.safeParse(metadata).success);
    for (const change of [{ academicYearStart: 1999 }, { periodKind: 'ANNUAL', periodNumber: 1 }, { periodKind: 'SEMESTER', periodNumber: 3 }, { periodKind: 'MONTH', periodNumber: 13 }, { periodEnd: '2026-02-30' }, { periodEnd: '2026-01-01' }]) assert(!schema.periodSchema.safeParse({ ...metadata, ...change }).success);
    assert.deepEqual(plain(schema.budgetTotals([{ allocated: '0.10', spent: '0.03' }, { allocated: '0.20', spent: '0.07' }])), { allocated: '0.30', spent: '0.10', balance: '0.20', utilization: '33.33' });
    assert.equal(schema.budgetTotals([{ allocated: '0', spent: '0' }]).utilization, null);
    assert.equal(schema.budgetTotals([{ allocated: '100', spent: '120' }]).balance, '-20.00');
    for (const value of ['-1', 'NaN', '1.001', '1e3']) assert(!schema.amountSchema.safeParse(value).success);
    assert.doesNotThrow(() => schema.budgetLineSchema.safeParse({ ...line, allocated: 'not-money', spent: '40' }));
    assert(!schema.budgetLineSchema.safeParse({ ...line, allocated: '100', spent: '120', publicNote: '' }).success);
    assert(schema.budgetLineSchema.safeParse({ ...line, allocated: '100', spent: '120', publicNote: 'Approved additional assistance.' }).success);
    assert(!schema.reportActionSchema.safeParse({ id: 'report-1', version: 1, action: 'publish', approvedForPublicRelease: false }).success);

    reset();
    const projection = service.toPublicTransparencyReport({ ...base(), status: 'PUBLISHED', publishedAt: new Date(), leaderEmail: 'synthetic-private', submittedLink: 'https://private.test', reviewNote: 'private-review', feedback: ['private-feedback'], preparerEmail: 'private-preparer' });
    const serialized = JSON.stringify(projection);
    for (const secret of ['synthetic-private', 'private.test', 'private-review', 'private-feedback', 'private-preparer']) assert(!serialized.includes(secret));
    assert.equal(projection.totals.spent, '40.00');
    const withdrawn = service.toPublicTransparencyReport({ ...base(), status: 'WITHDRAWN', withdrawalReason: 'Public withdrawal reason', withdrawnAt: new Date() });
    assert.equal(withdrawn.pdf, null); assert.equal(withdrawn.lines.length, 0); assert.equal(withdrawn.notes, null);
    rows.set('private', { ...base(), id: 'private' });
    rows.set('public', { ...base(), id: 'public', status: 'PUBLISHED' });
    assert.equal((await service.listPublicTransparencyReports()).length, 1);
    missingTransparencyTable = true;
    assert.equal((await service.listPublicTransparencyReports()).length, 0, 'An unapplied transparency migration must render the public empty state, not crash the portal.');

    reset(); active.clear(); await rejects(action('ready'), 'FORBIDDEN');
    reset(); await action('ready'); assert.equal(rows.get('report-1').preparerEmail, 'preparer@rtu.edu.ph');
    await rejects(action('save', { metadata, lines: [] }), 'REPORT_LOCKED');
    await rejects(action('publish', { approvedForPublicRelease: true }), 'SECOND_OFFICER_REQUIRED');
    await action('changes', { reason: 'Correct the figures.' }, 'publisher@rtu.edu.ph');
    assert.equal(rows.get('report-1').status, 'DRAFT'); assert.equal(rows.get('report-1').preparerEmail, null);
    await action('ready'); active.delete('preparer@rtu.edu.ph');
    await rejects(action('publish', { approvedForPublicRelease: true }, 'publisher@rtu.edu.ph'), 'FORBIDDEN');
    reset(); rows.get('report-1').pdfFileId = null; await rejects(action('ready'), 'INCOMPLETE_REPORT');
    reset(); rows.get('report-1').lines = []; await rejects(action('ready'), 'INCOMPLETE_REPORT');
    reset(); stagedPdfAvailable = false; await rejects(action('ready'), 'PDF_UNAVAILABLE');
    reset(); await rejects(service.changeTransparencyReport({ id: 'report-1', version: 99, action: 'ready' }, 'preparer@rtu.edu.ph'), 'VERSION_CONFLICT');
    conflictId = 'report-1'; await rejects(action('ready'), 'VERSION_CONFLICT'); assert.equal(rows.get('report-1').status, 'DRAFT');
    reset(); await action('ready'); await action('publish', { approvedForPublicRelease: true }, 'publisher@rtu.edu.ph');
    assert.equal(rows.get('report-1').status, 'PUBLISHED'); assert.equal(invalidations.length, 1);
    await rejects(action('save', { metadata, lines: [] }), 'REPORT_LOCKED'); await rejects(action('changes', { reason: 'Revision' }), 'REPORT_LOCKED');
    await action('withdraw', { reason: 'Synthetic privacy issue.' }); assert.equal(rows.get('report-1').status, 'WITHDRAWN'); assert.equal(invalidations.length, 2);

    reset(); rows.get('report-1').predecessorId = 'previous'; rows.get('report-1').correctionReason = 'Corrected synthetic allocation.';
    rows.set('previous', { ...base(), id: 'previous', status: 'PUBLISHED' });
    await action('ready'); conflictId = 'report-1';
    await rejects(action('publish', { approvedForPublicRelease: true }, 'publisher@rtu.edu.ph'), 'VERSION_CONFLICT');
    assert.equal(rows.get('previous').status, 'PUBLISHED', 'Failed correction must roll back predecessor transition');
    assert.equal(invalidations.length, 0);
    conflictId = null; await action('publish', { approvedForPublicRelease: true }, 'publisher@rtu.edu.ph');
    assert.equal(rows.get('previous').status, 'SUPERSEDED'); assert.equal(rows.get('report-1').predecessorId, 'previous'); assert.equal(invalidations.length, 1);

    const validation = load('lib/managed-pdf.ts', common);
    validation.validatePdfBuffer(Buffer.from('%PDF-1.7'), 'application/pdf');
    for (const [buffer, mime, code] of [[Buffer.from('fake'), 'application/pdf', 'INVALID_PDF'], [Buffer.from('%PDF-1.7'), 'image/png', 'INVALID_PDF'], [Buffer.alloc(20 * 1024 * 1024 + 1), 'application/pdf', 'PDF_SIZE']]) assert.throws(() => validation.validatePdfBuffer(buffer, mime), error => error.code === code);
    let withdrawDuringFetch = false;
    const pdf = load('lib/transparency-pdf.ts', { ...common, '@/lib/prisma': { prisma: db }, '@/lib/transparency': service, '@/lib/managed-pdf': validation, '@/lib/google-drive': {
        uploadManagedPdfToDrive: async (_file, folder) => { assert.equal(folder, 'synthetic-folder'); providerCalls++; return { fileId: 'uploaded-pdf', fileName: 'approved.pdf' }; },
        trashDriveFileById: async (id, folder) => { assert.equal(folder, 'synthetic-folder'); deleted.push(id); },
        getDrivePdfStreamById: async (_id, _key, folder) => { providerCalls++; assert.equal(folder, 'synthetic-folder'); if (withdrawDuringFetch) rows.get('report-1').status = 'WITHDRAWN'; return { stream: Readable.from(Buffer.from('%PDF-1.7')) }; },
    } });
    reset(); conflictId = 'report-1';
    await rejects(pdf.uploadTransparencyPdf('report-1', 1, new File(['%PDF-1.7'], 'approved.pdf', { type: 'application/pdf' }), 'preparer@rtu.edu.ph'), 'VERSION_CONFLICT');
    assert.deepEqual(deleted, ['uploaded-pdf'], 'Failed persistence must compensate uploaded Drive file');
    reset(); rows.get('report-1').status = 'READY'; await rejects(pdf.uploadTransparencyPdf('report-1', 1, new File(['%PDF-1.7'], 'approved.pdf', { type: 'application/pdf' }), 'preparer@rtu.edu.ph'), 'VERSION_CONFLICT'); assert.equal(providerCalls, 0);
    reset(); rows.get('report-1').status = 'PUBLISHED';
    const response = await pdf.streamTransparencyPdf('synthetic-pdf', true); assert.equal(response.headers.get('x-content-type-options'), 'nosniff'); assert.equal(response.headers.get('cache-control'), 'no-store'); assert.match(response.headers.get('content-disposition'), /^attachment/); assert.equal(await response.text(), '%PDF-1.7'); assert.equal(reads, 2);
    rows.get('report-1').status = 'WITHDRAWN'; await rejects(pdf.streamTransparencyPdf('synthetic-pdf', false), 'DOCUMENT_UNAVAILABLE'); assert.equal(providerCalls, 1);
    reset(); rows.get('report-1').status = 'PUBLISHED'; rows.get('report-1').pdfFolderId = 'wrong-folder'; await rejects(pdf.streamTransparencyPdf('synthetic-pdf', false), 'DOCUMENT_UNAVAILABLE'); assert.equal(providerCalls, 0);
    reset(); rows.get('report-1').status = 'PUBLISHED'; withdrawDuringFetch = true; await rejects(pdf.streamTransparencyPdf('synthetic-pdf', false), 'DOCUMENT_UNAVAILABLE');

    const student = load('lib/transparency-feedback.ts', { ...common, '@/lib/auth': { auth: async () => session } });
    reset(); session = null; await rejects(student.requireTransparencyStudent(), 'UNAUTHORIZED');
    session = { user: { email: 'external@example.test' } }; await rejects(student.requireTransparencyStudent(), 'UNAUTHORIZED');
    session = { user: { email: 'student@rtu.edu.ph', isDevSim: true } }; await rejects(student.requireTransparencyStudent(), 'UNAUTHORIZED');
    reset(); assert.equal((await student.requireTransparencyStudent()).email, 'student@rtu.edu.ph');
    const routeMocks = { ...common, '@/lib/prisma': { prisma: db }, '@/lib/transparency-feedback': student, '@/lib/rate-limit': { checkRateLimit: async () => ({ success: true }) }, '@/lib/api-responses': { rateLimitResponse: () => Response.json({}, { status: 429 }) }, '@/lib/request-guards': { requireSameOriginRequest: () => { if (!sameOrigin) throw new ApiError(403, 'SAME_ORIGIN', 'Denied'); } }, '@/lib/transparency-api': { transparencyJson: (data, status = 200) => Response.json(data, { status }), transparencyError: error => Response.json({ code: error.code }, { status: error.statusCode || 500 }), parseTransparencyBody: async (request, inputSchema) => inputSchema.parse(await request.json()) } };
    const mine = load('app/api/transparency/feedback/mine/route.ts', routeMocks);
    const post = load('app/api/transparency/feedback/route.ts', routeMocks);
    feedbackRows = [{ id: 'mine', submitterEmail: 'student@rtu.edu.ph', response: 'Private officer response' }, { id: 'other', submitterEmail: 'other@rtu.edu.ph', response: 'Other student reply' }];
    const owned = await (await mine.GET()).json(); assert.deepEqual(owned.feedback.map(item => item.id), ['mine']); assert.equal(lastFeedbackQuery.where.submitterEmail, 'student@rtu.edu.ph'); assert(!('submitterEmail' in lastFeedbackQuery.select));
    rows.get('report-1').status = 'PUBLISHED';
    const request = projectId => new Request('https://example.test/api/transparency/feedback', { method: 'POST', body: JSON.stringify({ reportId: 'report-1', projectId, category: 'QUESTION', message: 'Synthetic question about allocation.' }) });
    assert.equal((await post.POST(request('wrong-project'))).status, 400);
    assert.equal((await post.POST(request('line-1'))).status, 201); assert.equal(feedbackRows.at(-1).submitterEmail, 'student@rtu.edu.ph');
    sameOrigin = false; assert.equal((await post.POST(request(null))).status, 403);
    session = null; assert.equal((await mine.GET()).status, 401);
    const adminPage = fs.readFileSync(path.join(__dirname, '../app/services/admin/transparency/page.tsx'), 'utf8');
    assert.match(adminPage, /assertTransparencyOfficer\(email\)/, 'The workspace page must reject simulated officer sessions before rendering.');
    console.log('test-transparency-boundaries: PASS (synthetic behavioral schemas, workflow, correction rollback, PDF gating/compensation, feedback ownership)');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
