const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const path = require('node:path');
function load(file, mocks) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const loadedModule = { exports: {} };
    vm.runInNewContext(js, { module: loadedModule, exports: loadedModule.exports, require: name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), Date, console });
    return loadedModule.exports;
}
class ApiError extends Error { constructor(statusCode, code, message) { super(message); this.code = code; this.statusCode = statusCode; } }
class ClassroomPreflightError extends Error {}
let rows, providerCalls, failFinal, failure;
const db = {
    async create({ data }) {
        if (rows.has(data.idempotencyKey)) throw { code: 'P2002' };
        const record = { id: 'private-1', ...data };
        rows.set(data.idempotencyKey, record);
        return record;
    },
    async findUnique({ where }) { return rows.get(where.idempotencyKey); },
    async update({ data }) { if (failFinal && data.status === 'SUBMITTED') throw new Error('private database error'); Object.assign([...rows.values()][0], data); },
    async updateMany({ where, data }) { if (failFinal && data.status === 'SUBMITTED') throw new Error('private database error'); const row = [...rows.values()][0]; if (row.status !== where.status) return { count: 0 }; Object.assign(row, data); return { count: 1 }; },
};
const period = load('schemas/transparency.ts', {});
const schema = load('schemas/classroom.ts', { '@/schemas/transparency': period }).ClassroomSubmissionSchema;
const { submitTransparencyIntake } = load('lib/transparency-intake.ts', {
    'server-only': {}, '@/lib/prisma': { prisma: { transparencySubmission: db } }, '@/lib/api-errors': { ApiError },
    '@/lib/google-classroom': { ClassroomPreflightError, submitCourseWorkLink: async (params) => {
        providerCalls++;
        assert.equal([...rows.values()][0].status, 'RECONCILIATION', 'Private record must precede provider call');
        if (failure) throw failure;
        await params.beforeAttach();
        return { submissionId: 'google-1', state: 'TURNED_IN' };
    } },
});
const input = { courseId: '123456', courseWorkId: '789012', linkUrl: 'https://example.test/private', title: 'SSC Annual Report', academicYearStart: 2026, periodKind: 'ANNUAL', periodNumber: null, periodStart: '2026-08-01', periodEnd: '2027-07-31', turnIn: true };
const actor = { email: 'synthetic@rtu.edu.ph', name: 'Synthetic' };
function reset() { rows = new Map(); providerCalls = 0; failFinal = false; failure = null; }
async function run() {
    assert(schema.safeParse(input).success);
    assert(!schema.safeParse({ ...input, periodKind: 'MONTH', periodNumber: 13 }).success);
    assert(!schema.safeParse({ ...input, periodEnd: '2026-02-30' }).success);
    reset();
    const result = await submitTransparencyIntake(input, actor, 'synthetic-token', 'key');
    assert.equal(result.transparencySubmissionId, 'private-1');
    assert.equal((await submitTransparencyIntake(input, actor, 'synthetic-token', 'key')).replayed, true);
    assert.equal(providerCalls, 1);
    await assert.rejects(submitTransparencyIntake({ ...input, title: 'Changed report' }, actor, 'token', 'key'), error => error.code === 'IDEMPOTENCY_CONFLICT');
    reset(); failFinal = true;
    await assert.rejects(submitTransparencyIntake(input, actor, 'token', 'key'), error => error.code === 'RECONCILIATION_REQUIRED');
    assert.equal([...rows.values()][0].status, 'RECONCILIATION');
    await assert.rejects(submitTransparencyIntake(input, actor, 'token', 'key'), error => error.code === 'RECONCILIATION_REQUIRED');
    assert.equal(providerCalls, 1);
    reset(); failure = new Error('ambiguous provider mutation');
    await assert.rejects(submitTransparencyIntake(input, actor, 'token', 'key'), error => error.code === 'RECONCILIATION_REQUIRED');
    assert.equal([...rows.values()][0].status, 'RECONCILIATION');
    reset(); failure = new ClassroomPreflightError('before mutation');
    await assert.rejects(submitTransparencyIntake(input, actor, 'token', 'key'), error => error.code === 'CLASSROOM_PREFLIGHT_FAILED');
    assert.equal([...rows.values()][0].status, 'FAILED');
    failure = null;
    await submitTransparencyIntake(input, actor, 'token', 'key');
    assert.equal(rows.size, 1);
    assert.equal([...rows.values()][0].status, 'SUBMITTED');
    const route = fs.readFileSync(path.join(__dirname, '../app/api/classroom/submissions/route.ts'), 'utf8');
    assert(route.indexOf('if (!hasLeaderPrivilege(effectiveRole))') < route.indexOf('const result = await submitTransparencyIntake'));
    assert(route.includes("'Cache-Control': 'no-store'"));
    console.log('test-classroom-intake: PASS');
}
run().catch(error => { console.error(error); process.exitCode = 1; });

async function testReconciliation() {
    let active = true, age = 10 * 60_000, changed = false, recordStatus = 'RECONCILIATION', officerChecks = 0;
    const timestamp = new Date(Date.now() - age).toISOString();
    const next = { NextResponse: { json: (body, options = {}) => ({ body, status: options.status || 200 }) } };
    const { reconciliationSchema } = load('schemas/classroom.ts', { '@/schemas/transparency': period });
    const { PATCH } = load('app/api/admin/transparency/intake/route.ts', {
        'next/server': next, '@/lib/api-errors': { ApiError }, '@/schemas/classroom': { reconciliationSchema },
        '@/lib/api-responses': { withNoStore: value => value, rateLimitResponse: () => ({ status: 429 }) },
        '@/lib/admin-access': { requireActiveDatabaseOfficer: async () => { if (!active) throw new ApiError(403, 'FORBIDDEN', 'Denied'); return { email: 'officer@rtu.edu.ph' }; } },
        '@/lib/transparency': { assertTransparencyOfficer: async () => { officerChecks++; } },
        '@/lib/request-guards': { requireSameOriginRequest: () => {} },
        '@/lib/rate-limit': { checkRateLimit: async () => ({ success: true }) },
        '@/lib/security': { getClientIp: () => 'synthetic' }, '@/lib/audit': { logAuditAction: () => {} },
        '@/lib/prisma': { prisma: { $transaction: callback => callback({ transparencySubmission: { updateMany: async ({ where, data }) => {
            assert.equal(where.status, 'RECONCILIATION');
            assert.equal(where.updatedAt.equals.toISOString(), timestamp);
            assert(Date.now() - where.updatedAt.lte.getTime() >= 5 * 60_000);
            if (changed || age < 5 * 60_000 || recordStatus !== where.status) return { count: 0 };
            recordStatus = data.status; return { count: 1 };
        } } }) } },
    });
    const input = { id: 'intake', status: 'SUBMITTED', reviewNote: 'Verified in Classroom', classroomSubmissionId: '123456', expectedUpdatedAt: timestamp };
    assert(!reconciliationSchema.safeParse({ ...input, classroomSubmissionId: undefined }).success);
    const request = { json: async () => input };
    assert.equal((await PATCH(request)).status, 200);
    assert.equal(officerChecks, 1);
    assert.equal((await PATCH(request)).status, 409, 'Already resolved records must reject overwrite');
    recordStatus = 'RECONCILIATION'; age = 60_000;
    assert.equal((await PATCH(request)).status, 409, 'In-flight submissions must not be reconciled');
    age = 10 * 60_000; changed = true;
    assert.equal((await PATCH(request)).status, 409, 'Stale record timestamps must conflict');
    active = false;
    assert.equal((await PATCH(request)).status, 403);
    console.log('test-classroom-intake-reconciliation: PASS');
}
testReconciliation().catch(error => { console.error(error); process.exitCode = 1; });
