'use client';

import { TrackStatusBadge } from '@/components/track/TrackStatusBadge';

interface TrackCaseSummaryProps {
    ticketId: string;
    title: string;
    status: string;
    latestOfficialUpdate: string;
    isOwnerView: boolean;
    category?: string;
}

export function TrackCaseSummary({
    ticketId,
    title,
    status,
    latestOfficialUpdate,
    isOwnerView,
    category,
}: TrackCaseSummaryProps) {
    return (
        <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-slate-300">
                        {ticketId}{category ? ` • ${category}` : ''}
                    </p>
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white md:text-3xl">{title}</h2>
                </div>
                <TrackStatusBadge status={status} />
            </div>

            <div aria-label="Latest official update" className="mt-4 border-l-2 border-amber-400 bg-white/5 px-3.5 py-2.5">
                <p className="text-sm leading-relaxed text-slate-200">
                    <span className="font-semibold text-white">Latest update:</span> {latestOfficialUpdate}
                </p>
            </div>

            {!isOwnerView ? (
                <p className="mt-3 text-xs leading-relaxed text-slate-400">Privacy-protected view. Owner verification is required for full details.</p>
            ) : null}
        </div>
    );
}
