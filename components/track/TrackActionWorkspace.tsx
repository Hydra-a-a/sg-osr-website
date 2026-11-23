'use client';

import type { ReactNode } from 'react';
import { LockKeyhole } from 'lucide-react';

interface TrackActionWorkspaceProps {
    actionAllowed: boolean;
    children?: ReactNode;
}

export function TrackActionWorkspace({ actionAllowed, children }: TrackActionWorkspaceProps) {
    return (
        <section className="overflow-hidden rounded-xl border border-white/10 bg-[linear-gradient(145deg,rgba(12,22,36,0.72),rgba(11,20,34,0.56))] shadow-[0_20px_50px_rgba(4,10,22,0.2)]" aria-labelledby="ticket-follow-up-title">
            <div className="border-b border-white/10 px-5 py-4">
                <h3 id="ticket-follow-up-title" className="text-xl font-semibold tracking-tight text-white">Follow-up &amp; Appeals</h3>
            </div>

            {actionAllowed ? (
                children
            ) : (
                <div className="px-5 py-4">
                    <div className="flex items-start gap-3">
                        <LockKeyhole size={17} className="mt-0.5 shrink-0 text-amber-200" />
                        <div>
                            <h4 className="text-sm font-semibold text-white">Access restricted</h4>
                            <p className="mt-1 text-sm leading-relaxed text-slate-300">Follow-up messages, attachments, and appeals require ticket-owner access or a valid access token.</p>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
