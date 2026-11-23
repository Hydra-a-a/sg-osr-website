'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Loader2, MessageSquare, Paperclip, Save, Search, Send } from 'lucide-react';
import { AdminNotice, AdminPageShell } from '@/components/admin/AdminPageShell';
import AdminInspector from '@/components/admin/AdminInspector';
import AdminViewModeToggle from '@/components/admin/AdminViewModeToggle';

const STATUS_OPTIONS = ['Pending Review', 'Under Review', 'Approved', 'Rejected', 'Needs Revision'] as const;
type ProposalStatus = typeof STATUS_OPTIONS[number];

interface ProposalItem {
    proposalId: string;
    rowNumber: number;
    submittedAt: string;
    submitterEmail: string;
    submitterName: string;
    category: string;
    title: string;
    status: string;
    attachmentUrl: string;
    description: string;
    projectType: string;
    reviewNotes: string;
    updatedBy: string;
    updatedAt: string;
}

interface ProposalCommentItem {
    commentId: string;
    proposalId: string;
    timestamp: string;
    authorEmail: string;
    authorRole: string;
    authorName?: string;
    message: string;
    attachmentUrl: string;
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.pdf', '.doc', '.docx']);
const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export default function AdminProposalsPage() {
    const attachmentInputRef = useRef<HTMLInputElement>(null);
    const reviewAttachmentInputRef = useRef<HTMLInputElement>(null);
    const [proposals, setProposals] = useState<ProposalItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [query, setQuery] = useState('');
    const [viewMode, setViewMode] = useState<'list' | 'category'>('list');

    const [activeRow, setActiveRow] = useState<number | null>(null);
    const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
    const [status, setStatus] = useState<ProposalStatus>('Pending Review');
    const [reviewNotes, setReviewNotes] = useState('');
    const [reviewAttachment, setReviewAttachment] = useState<File | null>(null);
    const [reviewAttachmentError, setReviewAttachmentError] = useState('');
    const [comments, setComments] = useState<ProposalCommentItem[]>([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [commentsError, setCommentsError] = useState('');
    const [replyMessage, setReplyMessage] = useState('');
    const [replyAttachment, setReplyAttachment] = useState<File | null>(null);
    const [replyAttachmentError, setReplyAttachmentError] = useState('');
    const [replySubmitting, setReplySubmitting] = useState(false);

    const activeProposal = useMemo(
        () => proposals.find((proposal) => proposal.rowNumber === activeRow) || null,
        [proposals, activeRow]
    );

    const filteredProposals = useMemo(() => {
        const normalized = query.trim().toLowerCase();
        if (!normalized) return proposals;

        return proposals.filter((proposal) => (
            proposal.title.toLowerCase().includes(normalized)
            || proposal.status.toLowerCase().includes(normalized)
            || proposal.category.toLowerCase().includes(normalized)
            || proposal.submitterName.toLowerCase().includes(normalized)
            || proposal.submitterEmail.toLowerCase().includes(normalized)
        ));
    }, [proposals, query]);

    const groupedProposals = useMemo(() => {
        if (viewMode !== 'category') return [] as Array<[string, ProposalItem[]]>;
        const groups = new Map<string, ProposalItem[]>();
        filteredProposals.forEach((proposal) => {
            const category = proposal.category.trim() || 'Uncategorized';
            groups.set(category, [...(groups.get(category) || []), proposal]);
        });
        return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right, undefined, { sensitivity: 'base' }));
    }, [filteredProposals, viewMode]);

    useEffect(() => {
        let cancelled = false;

        const fetchComments = async () => {
            if (!activeProposal?.proposalId) {
                setComments([]);
                setCommentsError('');
                return;
            }

            setCommentsLoading(true);
            setCommentsError('');

            try {
                const response = await fetch(`/api/proposals/${encodeURIComponent(activeProposal.proposalId)}/comments`, {
                    cache: 'no-store',
                });
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data?.error?.message || data?.error || 'Unable to load proposal feedback thread.');
                }

                if (!cancelled) {
                    setComments(Array.isArray(data.comments) ? data.comments : []);
                }
            } catch (commentError: any) {
                if (!cancelled) {
                    setComments([]);
                    setCommentsError(commentError?.message || 'Unable to load proposal feedback thread.');
                }
            } finally {
                if (!cancelled) {
                    setCommentsLoading(false);
                }
            }
        };

        fetchComments();

        return () => {
            cancelled = true;
        };
    }, [activeProposal?.proposalId]);

    useEffect(() => {
        let cancelled = false;

        const fetchProposals = async () => {
            setLoading(true);
            setError('');

            try {
                const response = await fetch('/api/admin/proposals', { cache: 'no-store' });
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data?.error || 'Unable to load proposals queue.');
                }

                if (!cancelled) {
                    const rows: ProposalItem[] = Array.isArray(data.proposals) ? data.proposals : [];
                    setProposals(rows);
                    if (rows.length > 0) {
                        selectProposal(rows[0]);
                    }
                }
            } catch (fetchError: any) {
                if (!cancelled) {
                    setError(fetchError?.message || 'Unable to load proposals queue.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchProposals();

        return () => {
            cancelled = true;
        };
    }, []);

    function selectProposal(proposal: ProposalItem) {
        setActiveRow(proposal.rowNumber);
        setMobileDetailOpen(true);
        setStatus((STATUS_OPTIONS.includes(proposal.status as ProposalStatus) ? proposal.status : 'Pending Review') as ProposalStatus);
        setReviewNotes(proposal.reviewNotes || '');
        setReviewAttachment(null);
        setReviewAttachmentError('');
        setComments([]);
        setCommentsError('');
        setReplyMessage('');
        setReplyAttachment(null);
        setReplyAttachmentError('');
        setSuccess('');
    }

    function renderProposalCard(proposal: ProposalItem) {
        const isActive = activeRow === proposal.rowNumber;
        return <button
            key={`${proposal.rowNumber}-${proposal.title}`}
            type="button"
            onClick={() => selectProposal(proposal)}
            className={`w-full rounded-md border-l-2 border-y border-r px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 ${isActive
                ? 'border-amber-200 bg-amber-200/[0.08]'
                : 'border-white/10 border-l-transparent bg-slate-900/30 hover:border-l-amber-200/60 hover:bg-white/[0.035]'
            }`}
        >
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm md:text-base font-semibold text-white line-clamp-1">{proposal.title || 'Untitled Proposal'}</p>
                <span className="rounded-sm border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200">{proposal.status}</span>
            </div>
            <p className="mt-2 text-sm text-slate-300 line-clamp-1">{proposal.submitterName} • {proposal.projectType || 'N/A'}</p>
            <div className="mt-2 text-xs text-slate-400 flex flex-wrap gap-3">
                <span>{proposal.category || 'Uncategorized'}</span>
                <span>{proposal.submittedAt || 'No timestamp'}</span>
                <span>Row {proposal.rowNumber}</span>
            </div>
        </button>;
    }

    function handleReviewAttachmentChange(file: File | null) {
        if (!file) {
            setReviewAttachment(null);
            setReviewAttachmentError('');
            return;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
            setReviewAttachment(null);
            setReviewAttachmentError('Attachment must be 10 MB or smaller.');
            return;
        }
        const lowerName = file.name.toLowerCase();
        const ext = lowerName.includes('.') ? lowerName.slice(lowerName.lastIndexOf('.')) : '';
        if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
            setReviewAttachment(null);
            setReviewAttachmentError('Allowed files: PNG, JPG, PDF, DOC, and DOCX.');
            return;
        }
        if (file.type && !ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
            setReviewAttachment(null);
            setReviewAttachmentError('Unsupported attachment type.');
            return;
        }
        setReviewAttachment(file);
        setReviewAttachmentError('');
    }

    function handleAttachmentChange(file: File | null) {
        if (!file) {
            setReplyAttachment(null);
            setReplyAttachmentError('');
            return;
        }

        if (file.size > MAX_ATTACHMENT_BYTES) {
            setReplyAttachment(null);
            setReplyAttachmentError('Attachment must be 10MB or smaller.');
            return;
        }

        const lowerName = file.name.toLowerCase();
        const extension = lowerName.includes('.') ? lowerName.slice(lowerName.lastIndexOf('.')) : '';

        if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(extension)) {
            setReplyAttachment(null);
            setReplyAttachmentError('Allowed files: PNG, JPG, PDF, DOC, and DOCX.');
            return;
        }

        if (file.type && !ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
            setReplyAttachment(null);
            setReplyAttachmentError('Unsupported attachment type.');
            return;
        }

        setReplyAttachment(file);
        setReplyAttachmentError('');
    }

    async function handleSave() {
        if (!activeProposal) return;

        setSaving(true);
        setError('');
        setSuccess('');

        try {
            let response: Response;
            if (reviewAttachment) {
                const form = new FormData();
                form.set('rowNumber', String(activeProposal.rowNumber));
                form.set('status', status);
                form.set('reviewNotes', reviewNotes);
                form.set('reviewAttachment', reviewAttachment);
                response = await fetch('/api/admin/proposals', { method: 'PATCH', body: form });
            } else {
                response = await fetch('/api/admin/proposals', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ rowNumber: activeProposal.rowNumber, status, reviewNotes }),
                });
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data?.error || 'Failed to save proposal controls.');
            }

            setProposals((current) =>
                current.map((proposal) => {
                    if (proposal.rowNumber !== activeProposal.rowNumber) return proposal;
                    return {
                        ...proposal,
                        status,
                        reviewNotes,
                        updatedBy: data.updatedBy || proposal.updatedBy,
                        updatedAt: data.updatedAt || proposal.updatedAt,
                    };
                })
            );

            const incomingComments = Array.isArray(data.comments) ? data.comments : [];
            if (incomingComments.length > 0) {
                setComments((current) => {
                    const existingIds = new Set(current.map((comment) => comment.commentId));
                    return [
                        ...current,
                        ...incomingComments.filter((comment: ProposalCommentItem) => !existingIds.has(comment.commentId)),
                    ];
                });
            }

            setReviewAttachment(null);
            setReviewAttachmentError('');
            if (reviewAttachmentInputRef.current) reviewAttachmentInputRef.current.value = '';
            setSuccess('Proposal status and notes saved to the sheet.');
        } catch (saveError: any) {
            setError(saveError?.message || 'Failed to save proposal controls.');
        } finally {
            setSaving(false);
        }
    }

    async function handleReplySubmit() {
        if (!activeProposal?.proposalId || !replyMessage.trim() || replySubmitting) return;

        if (replyAttachmentError) {
            setCommentsError(replyAttachmentError);
            return;
        }

        setReplySubmitting(true);
        setCommentsError('');

        try {
            const payload = new FormData();
            payload.set('message', replyMessage);
            if (replyAttachment) {
                payload.set('attachment', replyAttachment);
            }

            const response = await fetch(`/api/proposals/${encodeURIComponent(activeProposal.proposalId)}/comments`, {
                method: 'POST',
                body: payload,
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.error?.message || data?.error || 'Failed to send officer follow-up.');
            }

            setComments((current) => [...current, data.comment]);
            setReplyMessage('');
            setReplyAttachment(null);
            setReplyAttachmentError('');
            if (attachmentInputRef.current) {
                attachmentInputRef.current.value = '';
            }
        } catch (replyError: any) {
            setCommentsError(replyError?.message || 'Failed to send officer follow-up.');
        } finally {
            setReplySubmitting(false);
        }
    }

    return (
        <AdminPageShell
            title="Project proposals console"
        >

                    <div className="admin-proposals-workspace mt-8">
                        <div className="admin-proposals-queue min-h-0 w-full rounded-md border border-white/10 bg-slate-900/40 p-4 md:p-5">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
                                <h2 className="text-xl font-semibold text-white">Sheet-Synced Proposals</h2>
                                <div className="flex w-full flex-col gap-2 sm:flex-row md:w-auto">
                                    <div className="relative w-full md:w-80">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                        <input
                                            value={query}
                                            onChange={(event) => setQuery(event.target.value)}
                                            placeholder="Search submitter, title, status..."
                                            className="w-full rounded-md border border-white/10 bg-slate-950/40 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-200/60 focus:ring-2 focus:ring-amber-200/15"
                                        />
                                    </div>
                                    <AdminViewModeToggle value={viewMode} onChange={setViewMode} allLabel="All proposals" />
                                </div>
                            </div>

                            {loading ? (
                                <div className="flex items-center justify-center py-16 text-slate-300 gap-2">
                                    <Loader2 size={18} className="animate-spin" /> Loading proposals...
                                </div>
                            ) : filteredProposals.length === 0 ? (
                                <div className="py-16 text-center text-slate-400">No proposals matched your filters.</div>
                            ) : (
                                <div className="max-h-[50dvh] overflow-y-auto overscroll-contain pr-1 space-y-3 sm:max-h-[62vh] xl:max-h-[calc(100dvh-18rem)]">
                                    {viewMode === 'category' ? groupedProposals.map(([category, categoryProposals]) => <section key={category} className="space-y-3"><div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2"><h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-amber-200">{category}</h3><span className="text-xs text-slate-500">{categoryProposals.length}</span></div>{categoryProposals.map(renderProposalCard)}</section>) : filteredProposals.map(renderProposalCard)}
                                </div>
                            )}
                        </div>

                        <AdminInspector mode="drawer" open={Boolean(activeProposal && mobileDetailOpen)} onClose={() => setMobileDetailOpen(false)} title={activeProposal?.title || 'Proposal inspector'} drawerSize="xl">
                            {!activeProposal ? (
                                <div className="text-slate-300 py-10">Select a proposal to edit controls.</div>
                            ) : (
                                <>
                                    <div className="mb-5">
                                        <p className="text-xs uppercase tracking-wide text-slate-400">Editing Proposal</p>
                                        <p className="text-xl font-bold text-white mt-1">{activeProposal.title || 'Untitled Proposal'}</p>
                                        <p className="text-sm text-slate-300 mt-2 line-clamp-4">{activeProposal.description || 'No description provided.'}</p>
                                    </div>

                                    {activeProposal.attachmentUrl ? (
                                        <a
                                            href={activeProposal.attachmentUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="mb-4 inline-flex items-center gap-1.5 text-sm text-amber-100 hover:text-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                                        >
                                            Open attached proposal document <ExternalLink size={14} />
                                        </a>
                                    ) : null}

                                    <div className="space-y-4">
                                        <label className="block">
                                            <span className="text-sm text-slate-300">Review Status</span>
                                            <select
                                                value={status}
                                                onChange={(event) => setStatus(event.target.value as ProposalStatus)}
                                                className="mt-1.5 w-full rounded-md border border-white/10 bg-slate-950/40 px-3 py-2.5 text-white outline-none focus:border-amber-200/60 focus:ring-2 focus:ring-amber-200/15"
                                            >
                                                {STATUS_OPTIONS.map((option) => (
                                                    <option key={option} value={option} className="bg-slate-900">{option}</option>
                                                ))}
                                            </select>
                                        </label>

                                        <label className="block">
                                            <span className="text-sm text-slate-300">Review Notes</span>
                                            <textarea
                                                value={reviewNotes}
                                                onChange={(event) => setReviewNotes(event.target.value)}
                                                rows={8}
                                                className="mt-1.5 w-full resize-none rounded-md border border-white/10 bg-slate-950/40 px-3 py-2.5 text-white outline-none focus:border-amber-200/60 focus:ring-2 focus:ring-amber-200/15"
                                                placeholder="Document reviewer rationale and action items..."
                                            />
                                        </label>

                                        {/* Optional attachment for the review note */}
                                        <div className="rounded-md border border-white/10 bg-slate-950/25 p-3">
                                            <p className="text-xs font-medium text-slate-300 mb-2 flex items-center gap-1.5">
                                                <Paperclip size={12} />
                                                Supporting Document <span className="text-slate-500 font-normal">(optional — appended to thread)</span>
                                            </p>
                                            <input
                                                ref={reviewAttachmentInputRef}
                                                type="file"
                                                id="review-note-attachment"
                                                accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                                                className="hidden"
                                                onChange={(e) => handleReviewAttachmentChange(e.target.files?.[0] || null)}
                                            />
                                            <label
                                                htmlFor="review-note-attachment"
                                                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-white/20 bg-white/5 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/10 focus-within:ring-2 focus-within:ring-amber-200"
                                            >
                                                <Paperclip size={13} />
                                                {reviewAttachment ? reviewAttachment.name : 'Attach file...'}
                                            </label>
                                            {reviewAttachment && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setReviewAttachment(null); setReviewAttachmentError(''); if (reviewAttachmentInputRef.current) reviewAttachmentInputRef.current.value = ''; }}
                                                    className="ml-2 text-xs text-red-300 hover:text-red-200 transition"
                                                >
                                                    Remove
                                                </button>
                                            )}
                                            {reviewAttachmentError && <p className="mt-1.5 text-xs text-red-300">{reviewAttachmentError}</p>}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleSave}
                                            disabled={saving}
                                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-amber-100/50 bg-amber-200 px-4 py-3 font-semibold text-slate-950 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                                            Save Proposal Controls
                                        </button>
                                    </div>
                                </>
                            )}
                        </AdminInspector>
                    </div>

                    {activeProposal ? (
                        <details open className="mt-6 rounded-md border border-white/10 bg-slate-900/40 p-4 md:p-5">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 mb-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200">
                                <div>
                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                        <MessageSquare size={18} className="text-amber-100" />
                                        Proposal Feedback Loop
                                    </h2>
                                    <p className="text-sm text-slate-400 mt-1">Officer replies, submitter follow-ups, and attachment links are all shown here.</p>
                                </div>
                                {commentsLoading ? (
                                    <div className="flex items-center gap-2 text-sm text-slate-300">
                                        <Loader2 size={16} className="animate-spin" /> Loading thread...
                                    </div>
                                ) : null}
                            </summary>

                            {commentsError ? (
                                <p className="mb-4 text-sm text-red-300">{commentsError}</p>
                            ) : null}

                            {comments.length === 0 ? (
                                <p className="text-sm text-slate-400 italic mb-6">No feedback entries yet.</p>
                            ) : (
                                <div className="space-y-4 mb-6 max-h-[32rem] overflow-auto pr-1">
                                    {comments.map((comment) => {
                                        const isOfficer = comment.authorRole === 'OFFICER';
                                        return (
                                            <div
                                                key={comment.commentId}
                                                className={`rounded-md border-l-2 border-y border-r p-4 ${isOfficer
                                                    ? 'border-emerald-400/25 bg-emerald-500/10'
                                                    : 'border-white/10 bg-white/5'
                                                }`}
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-semibold text-white">
                                                            {comment.authorName || (isOfficer ? 'OSR Officer' : activeProposal.submitterName || 'Submitter')}
                                                        </span>
                                                        <span className={`rounded-sm border px-2 py-0.5 text-[11px] ${isOfficer
                                                            ? 'border-emerald-300/25 bg-emerald-300/15 text-emerald-100'
                                                            : 'border-white/10 bg-white/10 text-slate-200'
                                                        }`}>
                                                            {comment.authorRole}
                                                        </span>
                                                    </div>
                                                    <span className="text-xs text-slate-400">{comment.timestamp}</span>
                                                </div>
                                                <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">{comment.message}</p>
                                                {comment.attachmentUrl ? (
                                                    <a
                                                        href={comment.attachmentUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-amber-100 hover:text-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                                                    >
                                                        <Paperclip size={14} />
                                                        Open attachment
                                                    </a>
                                                ) : null}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            <div className="space-y-4">
                                <label className="block">
                                    <span className="text-sm text-slate-300">Post Officer Follow-up</span>
                                    <textarea
                                        value={replyMessage}
                                        onChange={(event) => setReplyMessage(event.target.value)}
                                        rows={5}
                                        className="mt-1.5 w-full resize-none rounded-md border border-white/10 bg-slate-950/40 px-3 py-2.5 text-white outline-none focus:border-amber-200/60 focus:ring-2 focus:ring-amber-200/15"
                                        placeholder="Post a follow-up, request clarifications, or acknowledge submitted revisions..."
                                    />
                                </label>

                                <div className="rounded-md border border-white/10 bg-slate-950/25 p-4">
                                    <input
                                        ref={attachmentInputRef}
                                        type="file"
                                        className="hidden"
                                        accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                                        onChange={(event) => handleAttachmentChange(event.target.files?.[0] || null)}
                                    />
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-medium text-white">Optional attachment</p>
                                            <p className="text-xs text-slate-400 mt-1">Attach annotated files, review sheets, or decision documents.</p>
                                            {replyAttachment ? (
                                                <p className="mt-2 text-xs text-amber-100">{replyAttachment.name}</p>
                                            ) : null}
                                            {replyAttachmentError ? (
                                                <p className="text-xs text-red-300 mt-2">{replyAttachmentError}</p>
                                            ) : null}
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => attachmentInputRef.current?.click()}
                                                className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                                            >
                                                <Paperclip size={15} />
                                                Choose File
                                            </button>
                                            {replyAttachment ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setReplyAttachment(null);
                                                        setReplyAttachmentError('');
                                                        if (attachmentInputRef.current) {
                                                            attachmentInputRef.current.value = '';
                                                        }
                                                    }}
                                                    className="rounded-md border border-red-400/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-100 transition hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                                                >
                                                    Remove
                                                </button>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleReplySubmit}
                                    disabled={replySubmitting || !replyMessage.trim()}
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-amber-100/50 bg-amber-200 px-4 py-3 font-semibold text-slate-950 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {replySubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                                    Send Officer Reply
                                </button>
                            </div>
                        </details>
                    ) : null}

                    {success ? <div className="mt-6"><AdminNotice tone="success">{success}</AdminNotice></div> : null}

                    {error ? <div className="mt-6"><AdminNotice tone="danger" role="alert">{error}</AdminNotice></div> : null}
        </AdminPageShell>
    );
}
