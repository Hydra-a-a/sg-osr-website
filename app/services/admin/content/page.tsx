import { Suspense } from 'react';
import AdminContentWorkspace from '@/components/admin/AdminContentWorkspace';

export default function AdminContentPage() {
    return (
        <Suspense fallback={<div className="rounded-md border border-white/10 bg-slate-900/40 px-5 py-8 text-sm text-slate-400">Loading website content workspace…</div>}>
            <AdminContentWorkspace />
        </Suspense>
    );
}
