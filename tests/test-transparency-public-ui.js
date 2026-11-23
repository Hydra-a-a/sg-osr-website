const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const root = path.resolve(__dirname, '..');
let reports = [];
let session = null;
function load(file) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    const compiled = { exports: {} };
    vm.runInNewContext(js, { module: compiled, exports: compiled.exports, require: name => {
        if (name === 'next/link') return function TestLink({ children, ...props }) { return React.createElement('a', props, children); };
        if (name === 'next/navigation') return { notFound() { throw new Error('NOT_FOUND'); } };
        if (name === '@/lib/auth') return { auth: async () => session };
        if (name === '@/lib/transparency') return { listPublicTransparencyReports: async () => reports, getPublicTransparencyReport: async slug => reports.find(report => report.slug === slug) };
        if (name.startsWith('@/components/transparency/')) return load(`${name.slice(2)}.tsx`);
        return require(name);
    }, Date, Intl, console });
    return compiled.exports;
}
const line = { id: 'line-1', projectTitle: 'Synthetic scholarship support', projectCode: '', category: 'Assistance', publicNote: 'Additional approved support explains the variance.', allocated: '100.00', spent: '120.00', balance: '-20.00', utilization: '120.00' };
const report = { id: 'report-1', slug: 'synthetic-report', title: 'Synthetic report for tests', organizationName: 'Supreme Student Council', academicYearStart: 2026, periodKind: 'SEMESTER', periodNumber: 1, periodStart: '2026-08-01', periodEnd: '2026-12-31', asOfDate: '2026-09-01', publishedAt: '2026-09-02', status: 'PUBLISHED', notes: 'Synthetic notes', correctionReason: null, withdrawalReason: null, withdrawnAt: null, predecessor: null, successor: null, pdf: { fileId: 'synthetic-file', fileName: 'synthetic.pdf' }, lines: [line], totals: { allocated: '100.00', spent: '120.00', balance: '-20.00', utilization: '120.00' } };

async function run() {
    const Page = load('app/transparency/page.tsx').default;
    const Detail = load('app/transparency/financial-statements/[slug]/page.tsx').default;
    const renderPage = async params => renderToStaticMarkup(await Page({ searchParams: Promise.resolve(params) }));
    let html = await renderPage({});
    assert.match(html, /No financial reports published yet/);
    assert.doesNotMatch(html, /₱0|Total allocated|<iframe|Classroom/);
    reports = [report];
    html = await renderPage({});
    assert.match(html, /method="get"/);
    assert.match(html, /Above allocation/);
    assert.match(html, /Additional approved support/);
    assert.match(html, /download=1/);
    assert.doesNotMatch(html, /<iframe|<embed|<object/);
    assert.match(await renderPage({ q: 'does-not-match' }), /No projects match these filters/);
    assert.match(await renderPage({ year: '2020' }), /No current published report matches/);
    html = renderToStaticMarkup(await Detail({ params: Promise.resolve({ slug: report.slug }) }));
    assert.match(html, /Sign in with your RTU account/);
    assert.doesNotMatch(html, /Send private feedback/);
    session = { user: { email: 'synthetic@rtu.edu.ph' } };
    html = renderToStaticMarkup(await Detail({ params: Promise.resolve({ slug: report.slug }) }));
    assert.match(html, /Send private feedback/);
    assert.match(html, /Load my feedback/);
    reports = [{ ...report, status: 'WITHDRAWN', withdrawalReason: 'Synthetic privacy withdrawal', withdrawnAt: '2026-09-03' }];
    html = renderToStaticMarkup(await Detail({ params: Promise.resolve({ slug: report.slug }) }));
    assert.match(html, /Synthetic privacy withdrawal/);
    assert.doesNotMatch(html, /View document|Download PDF|Synthetic scholarship support|Total allocated|Send private feedback/);
    session = { user: { email: 'synthetic@rtu.edu.ph', isDevSim: true } };
    reports = [report];
    assert.match(renderToStaticMarkup(await Detail({ params: Promise.resolve({ slug: report.slug }) })), /Sign in with your RTU account/);
    reports = [{ ...report, status: 'SUPERSEDED', successor: { slug: 'correction', title: 'Corrected synthetic report', publishedAt: '2026-09-03', correctionReason: 'Corrected allocation' } }];
    html = renderToStaticMarkup(await Detail({ params: Promise.resolve({ slug: report.slug }) }));
    assert.match(html, /Corrected allocation/);
    assert.match(html, /financial-statements\/correction/);
    assert.match(html, /View document/);
    const { ProjectRegistry, money } = load('components/transparency/ReportView.tsx');
    assert.equal(money('299999999999999.99'), '₱299,999,999,999,999.99');
    assert.equal(money('-0.01'), '-₱0.01');
    assert.match(renderToStaticMarkup(React.createElement(ProjectRegistry, { lines: [{ ...line, allocated: '0.00', spent: '0.00', balance: '0.00', utilization: null }] })), /Unavailable/);
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'app/transparency/layout.tsx'), 'utf8'), /AuthProvider|auth\(/);
    assert.match(fs.readFileSync(path.join(root, 'app/transparency/submit/layout.tsx'), 'utf8'), /AuthProvider/);
    if (process.argv.includes('--browser')) {
        const postcss = require('postcss');
        const tailwind = require('@tailwindcss/postcss');
        const { chromium } = require('playwright');
        const { AxeBuilder } = require('@axe-core/playwright');
        const cssFile = path.join(root, 'app/globals.css');
        const css = await postcss([tailwind()]).process(fs.readFileSync(cssFile, 'utf8'), { from: cssFile });
        const browser = await chromium.launch({ headless: true });
        try {
            const context = await browser.newContext({ reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.route('**/*', route => route.abort());
            for (const width of [390, 1440]) {
                await page.setViewportSize({ width, height: 900 });
                for (const state of ['empty', 'published', 'withdrawn', 'superseded']) {
                    reports = state === 'empty' ? [] : [{ ...report, status: state === 'withdrawn' ? 'WITHDRAWN' : state === 'superseded' ? 'SUPERSEDED' : 'PUBLISHED', withdrawalReason: 'Synthetic privacy withdrawal', withdrawnAt: '2026-09-03', successor: state === 'superseded' ? { slug: 'correction', title: 'Corrected synthetic report', publishedAt: '2026-09-03', correctionReason: 'Corrected allocation' } : null }];
                    const content = state === 'empty' ? await renderPage({}) : renderToStaticMarkup(await Detail({ params: Promise.resolve({ slug: report.slug }) }));
                    await page.setContent(`<!doctype html><html lang="en"><head><title>Synthetic transparency test</title><style>${css.css}</style></head><body><main>${content}</main></body></html>`);
                    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${state} overflows at ${width}px`);
                    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
                    assert.deepEqual(results.violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) })), [], `${state} accessibility at ${width}px`);
                    await page.keyboard.press('Tab');
                    assert(await page.evaluate(() => document.activeElement !== document.body), 'Keyboard focus must reach a control');
                }
            }
            console.log('Synthetic browser layouts: PASS (390px and 1440px, four states, axe, keyboard, reduced motion; no live routes/providers)');
        } finally { await browser.close(); }
    }
    console.log('test-transparency-public-ui: PASS (synthetic SSR, filtering, financial states, PDF gating, feedback visibility)');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
