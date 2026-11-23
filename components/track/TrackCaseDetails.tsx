'use client';

import { Paperclip } from 'lucide-react';
import type { TrackTicket } from '@/components/track/types';

interface TrackCaseDetailsProps {
    ticket: TrackTicket;
    submittedAtLabel: string;
}

export function TrackCaseDetails({ ticket, submittedAtLabel }: TrackCaseDetailsProps) {
    return (
        <section className="border-t border-white/10 pt-4" aria-labelledby="ticket-details-title">
            <h3 id="ticket-details-title" className="sr-only">Case details</h3>

            <dl className="grid gap-x-5 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
                <div className="min-w-0">
                    <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Student ID</dt>
                    <dd className="break-words font-medium text-white">{ticket.studentId || 'N/A'}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Campus</dt>
                    <dd className="break-words font-medium text-white">{ticket.campus || 'N/A'}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">College / Institute</dt>
                    <dd className="break-words font-medium text-white">{ticket.college || 'N/A'}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Submitted</dt>
                    <dd className="break-words font-medium text-white">{submittedAtLabel}</dd>
                </div>
            </dl>

            {ticket.complaintNarrative?.trim() ? (
                <div className="mt-5 border-t border-white/10 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Complaint narrative</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{ticket.complaintNarrative}</p>
                </div>
            ) : null}

            {ticket.attachmentUrl?.trim() ? (
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Original attachment</span>
                    {ticket.attachmentUrl.startsWith('https://') ? (
                        <a
                            href={ticket.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-200 hover:underline focus:outline-none focus:ring-2 focus:ring-sky-300/40"
                        >
                            <Paperclip size={15} />
                            View attachment
                        </a>
                    ) : (
                        <p className="text-sm text-slate-400">Attachment link is unavailable.</p>
                    )}
                </div>
            ) : null}
        </section>
    );
}
