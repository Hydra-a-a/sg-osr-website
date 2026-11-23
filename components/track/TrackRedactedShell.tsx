'use client';

import { LockKeyhole } from 'lucide-react';

interface TrackRedactedShellProps {
    ticketId: string;
    status: string;
    submittedAtLabel: string;
}

export function TrackRedactedShell({ ticketId, status, submittedAtLabel }: TrackRedactedShellProps) {
    return (
        <section className="mt-4 border-t border-white/10 pt-4" aria-labelledby="privacy-protected-ticket-title">
            <div className="flex items-start gap-3">
                <LockKeyhole size={17} className="mt-0.5 shrink-0 text-amber-200" />
                <div className="min-w-0">
                    <h3 id="privacy-protected-ticket-title" className="text-sm font-semibold text-white">Privacy protected ticket</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-300">Status is visible; narrative, attachments, discussion, and sensitive metadata require owner verification.</p>
                    <p className="mt-2 text-xs text-slate-400">
                        <span className="font-mono text-slate-300">{ticketId}</span> · {status} · Submitted {submittedAtLabel}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">Sign in with the filing account or reopen the ticket with the confirmation access token.</p>
                </div>
            </div>
        </section>
    );
}
