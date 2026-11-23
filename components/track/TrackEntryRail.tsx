'use client';

import type { StoredTicket } from '@/components/track/types';

interface TrackEntryRailProps {
    history: StoredTicket[];
    authStatus: 'authenticated' | 'loading' | 'unauthenticated';
    activeTicketId?: string;
    onSelectHistory: (ticketId: string) => void;
    formatShortDate: (value: string) => string;
}

export function TrackEntryRail({
    history,
    authStatus,
    activeTicketId,
    onSelectHistory,
    formatShortDate,
}: TrackEntryRailProps) {
    return (
        <aside className="h-fit overflow-hidden rounded-xl border border-white/10 bg-[linear-gradient(145deg,rgba(12,22,36,0.72),rgba(11,20,34,0.56))] shadow-[0_20px_50px_rgba(4,10,22,0.2)]" aria-labelledby="ticket-history-title">
            <div className="p-4 md:p-5">
                <h2 id="ticket-history-title" className="text-xl font-semibold tracking-tight text-white">My cases</h2>
            </div>

            {history.length > 0 ? (
                <ul className="max-h-[68vh] divide-y divide-white/10 overflow-auto border-y border-white/10">
                    {history.slice(0, 25).map((item) => {
                        const isActive = item.id === activeTicketId;

                        return (
                            <li key={item.id}>
                                <button
                                    type="button"
                                    onClick={() => onSelectHistory(item.id)}
                                    className={`w-full border-l-2 px-3 py-3 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-300/60 ${
                                        isActive
                                            ? 'border-amber-300 bg-amber-300/10'
                                            : 'border-transparent hover:border-amber-300/50 hover:bg-white/5'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <p className="min-w-0 truncate font-mono text-xs font-semibold text-white">{item.id}</p>
                                        <span className="shrink-0 text-xs text-slate-400">{formatShortDate(item.submittedAt)}</span>
                                    </div>
                                    <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
                                        <span className="shrink-0 font-medium text-slate-300">{item.category || 'General grievance'}</span>
                                        {item.subject ? <span aria-hidden="true">·</span> : null}
                                        {item.subject ? <span className="min-w-0 truncate">{item.subject}</span> : null}
                                    </p>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="border-t border-white/10 px-4 py-4 text-sm text-slate-400 md:px-5">
                    {authStatus === 'authenticated' ? 'No saved cases' : 'Sign in to view your cases'}
                </p>
            )}
        </aside>
    );
}
