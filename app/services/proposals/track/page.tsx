'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { NoncedStyle } from '@/components/CspNonceProvider';
import { formatManilaDateTime, formatManilaShortDate } from '@/lib/date-time';
import {
    AlertCircle,
    CheckCircle2,
    ChevronRight,
    Clock3,
    FileText,
    Loader2,
    MessageSquare,
    Search,
    Send,
    UploadCloud,
} from 'lucide-react';

type ProposalStatus = 'Pending Review' | 'Under Review' | 'Approved' | 'Rejected' | 'Needs Revision';

interface ProposalItem {
    proposalId: string;
    rowNumber: number;
    submittedAt: string;
    submitterEmail: string;
    submitterName: string;
    category: string;
    title: string;
    status: ProposalStatus;
    attachmentUrl: string;
    description: string;
    projectType: string;
    reviewNotes: string;
    updatedBy: string;
    updatedAt: string;
}

interface ProposalComment {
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

const ACCESS_TOKEN_STORAGE_KEY = 'osr_proposal_access_tokens';

const TIMELINE_STEPS: Array<{
    label: string;
    activeFor: ProposalStatus[];
}> = [
    {
        label: 'Submitted',
        activeFor: ['Pending Review', 'Under Review', 'Needs Revision', 'Approved', 'Rejected'],
    },
    {
        label: 'Under Review',
        activeFor: ['Under Review', 'Needs Revision', 'Approved', 'Rejected'],
    },
    {
        label: 'Revisions Needed',
        activeFor: ['Needs Revision'],
    },
    {
        label: 'Board Decision',
        activeFor: ['Approved', 'Rejected'],
    },
];

function getFileExtension(fileName: string): string {
    const lowered = fileName.toLowerCase();
    return lowered.includes('.') ? lowered.slice(lowered.lastIndexOf('.')) : '';
}

function normalizeProposalId(value: string): string {
    return String(value || '').trim().toUpperCase();
}

function loadStoredAccessTokens(): Record<string, string> {
    try {
        const raw = sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
        return {};
    }
}

function saveStoredAccessToken(proposalId: string, accessToken: string): void {
    const normalizedProposalId = normalizeProposalId(proposalId);
    const normalizedToken = String(accessToken || '').trim();
    if (!normalizedProposalId || !normalizedToken) {
        return;
    }

    try {
        const existing = loadStoredAccessTokens();
        existing[normalizedProposalId] = normalizedToken;
        sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, JSON.stringify(existing));
    } catch {
    }
}

function getStoredAccessToken(proposalId: string): string {
    const normalizedProposalId = normalizeProposalId(proposalId);
    if (!normalizedProposalId) {
        return '';
    }

    return loadStoredAccessTokens()[normalizedProposalId] || '';
}

function Timeline({ status }: { status: ProposalStatus }) {
    const currentIndex = TIMELINE_STEPS.findLastIndex((step) => step.activeFor.includes(status));

    return (
        <section className="border-t border-white/10 pt-4" aria-labelledby="proposal-progress-title">
            <h3 id="proposal-progress-title" className="sr-only">Proposal progress</h3>
            <ol className="relative grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 sm:before:absolute sm:before:left-[9%] sm:before:right-[9%] sm:before:top-4 sm:before:h-px sm:before:bg-white/10 sm:before:content-['']">
                {TIMELINE_STEPS.map((step, index) => {
                    const isActive = step.activeFor.includes(status);
                    const isCurrent = currentIndex === index;
                    return (
                        <li key={step.label} className="relative flex min-w-0 items-center gap-2 sm:block sm:text-center">
                            <div className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border sm:mx-auto ${
                                isActive
                                    ? isCurrent && status !== 'Approved' && status !== 'Rejected'
                                        ? 'border-sky-300/30 bg-sky-400/20 text-sky-200'
                                        : 'border-emerald-300/30 bg-emerald-400/20 text-emerald-200'
                                    : 'border-white/10 bg-[#173252] text-slate-500'
                            }`}>
                                {isActive ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
                            </div>
                            <p className={`min-w-0 text-xs font-semibold sm:mt-2 ${isActive ? 'text-white' : 'text-slate-400'}`}>{step.label}</p>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

export default function ProposalTrackingPage() {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [query, setQuery] = useState('');
    const [proposals, setProposals] = useState<ProposalItem[]>([]);
    const [selectedId, setSelectedId] = useState('');
    const [proposal, setProposal] = useState<ProposalItem | null>(null);
    const [comments, setComments] = useState<ProposalComment[]>([]);
    const [message, setMessage] = useState('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [attachmentError, setAttachmentError] = useState('');
    const [loadingList, setLoadingList] = useState(true);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [loadingComments, setLoadingComments] = useState(false);
    const [posting, setPosting] = useState(false);
    const [error, setError] = useState('');
    const [threadError, setThreadError] = useState('');

    useEffect(() => {
        let cancelled = false;

        const fetchProposalList = async () => {
            setLoadingList(true);
            setError('');

            try {
                const response = await fetch('/api/proposals', { cache: 'no-store' });
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data?.error?.message || data?.error || 'Unable to load proposals.');
                }

                if (cancelled) {
                    return;
                }

                const rows: ProposalItem[] = Array.isArray(data.proposals) ? data.proposals : [];
                setProposals(rows);

                const searchParams = new URLSearchParams(window.location.search);
                const initialId = normalizeProposalId(searchParams.get('id') || '');
                const initialAccessToken = String(searchParams.get('access') || '').trim();
                if (initialId && initialAccessToken) {
                    saveStoredAccessToken(initialId, initialAccessToken);
                }
                const fallbackId = initialId || rows[0]?.proposalId || '';
                setQuery(fallbackId);
                setSelectedId(fallbackId);
            } catch (fetchError: unknown) {
                if (!cancelled) {
                    setError(fetchError instanceof Error ? fetchError.message : 'Unable to load proposals.');
                }
            } finally {
                if (!cancelled) {
                    setLoadingList(false);
                }
            }
        };

        fetchProposalList();

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        const loadProposal = async () => {
            if (!selectedId) {
                setProposal(null);
                setComments([]);
                return;
            }

            setLoadingDetail(true);
            setLoadingComments(true);
            setError('');
            setThreadError('');

            try {
                const accessToken = getStoredAccessToken(selectedId);
                const querySuffix = accessToken ? `?access=${encodeURIComponent(accessToken)}` : '';
                const [proposalResponse, commentsResponse] = await Promise.all([
                    fetch(`/api/proposals/${encodeURIComponent(selectedId)}${querySuffix}`, { cache: 'no-store' }),
                    fetch(`/api/proposals/${encodeURIComponent(selectedId)}/comments${querySuffix}`, { cache: 'no-store' }),
                ]);

                const proposalData = await proposalResponse.json();
                const commentsData = await commentsResponse.json();

                if (!proposalResponse.ok) {
                    throw new Error(proposalData?.error?.message || proposalData?.error || 'Unable to load that proposal.');
                }

                if (!cancelled) {
                    setProposal(proposalData.proposal || null);
                    setComments(Array.isArray(commentsData.comments) ? commentsData.comments : []);
                    router.replace(`?id=${encodeURIComponent(selectedId)}`);
                }

                if (!commentsResponse.ok && !cancelled) {
                    setThreadError(commentsData?.error?.message || commentsData?.error || 'Unable to load discussion thread.');
                }
            } catch (loadError: unknown) {
                if (!cancelled) {
                    setProposal(null);
                    setComments([]);
                    setError(loadError instanceof Error ? loadError.message : 'Unable to load that proposal.');
                }
            } finally {
                if (!cancelled) {
                    setLoadingDetail(false);
                    setLoadingComments(false);
                }
            }
        };

        loadProposal();

        return () => {
            cancelled = true;
        };
    }, [router, selectedId]);

    function handleSelectProposal(proposalId: string) {
        const normalized = normalizeProposalId(proposalId);
        setSelectedId(normalized);
        setQuery(normalized);
    }

    function handleAttachmentChange(file: File | null) {
        if (!file) {
            setAttachment(null);
            setAttachmentError('');
            return;
        }

        if (file.size > MAX_ATTACHMENT_BYTES) {
            setAttachment(null);
            setAttachmentError('Attachment must be 10MB or smaller.');
            return;
        }

        const extension = getFileExtension(file.name);
        if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(extension)) {
            setAttachment(null);
            setAttachmentError('Allowed files: PNG, JPG, PDF, DOC, and DOCX.');
            return;
        }

        if (file.type && !ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
            setAttachment(null);
            setAttachmentError('Unsupported file type for discussion attachment.');
            return;
        }

        setAttachment(file);
        setAttachmentError('');
    }

    async function handleCommentSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (!selectedId || !message.trim() || posting) {
            return;
        }

        if (attachmentError) {
            setThreadError(attachmentError);
            return;
        }

        setPosting(true);
        setThreadError('');

        try {
            const payload = new FormData();
            payload.set('message', message);
            payload.set('trackingToken', getStoredAccessToken(selectedId));
            if (attachment) {
                payload.set('attachment', attachment);
            }

            const response = await fetch(`/api/proposals/${encodeURIComponent(selectedId)}/comments`, {
                method: 'POST',
                body: payload,
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data?.error?.message || data?.error || 'Unable to post proposal comment.');
            }

            setComments((current) => [...current, data.comment]);
            setMessage('');
            setAttachment(null);
            setAttachmentError('');
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        } catch (submitError: unknown) {
            setThreadError(submitError instanceof Error ? submitError.message : 'Unable to post proposal comment.');
        } finally {
            setPosting(false);
        }
    }

    return (
        <div className="proposal-shell relative overflow-hidden min-h-screen">
            <div className="proposal-noise" aria-hidden="true" />
            <section className="relative z-10 pb-4 pt-6">
                <div className="container-main mx-auto w-full max-w-7xl">
                    <header className="mb-6 flex flex-col gap-4 border-b border-white/10 pb-4 md:flex-row md:items-end md:justify-between">
                        <div>
                            <h1 className="text-[28px] font-bold leading-tight tracking-tight text-white md:text-[32px]">Track a proposal</h1>
                            <p className="mt-1 text-sm text-slate-200">
                                View proposal status, decisions, and reviewer feedback.
                            </p>
                        </div>

                        <div className="w-full md:w-auto">
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    handleSelectProposal(query);
                                }}
                                className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
                            >
                                <label className="sr-only" htmlFor="proposal-tracker-id">Proposal ID</label>
                                <div className="flex h-10 min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3 sm:w-72">
                                    <Search size={16} className="shrink-0 text-slate-400" />
                                    <input
                                        id="proposal-tracker-id"
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                        placeholder="Enter Proposal ID (e.g. PROP-00002)"
                                        className="min-w-0 flex-1 bg-transparent font-mono text-sm text-white outline-none placeholder:text-slate-500"
                                        spellCheck={false}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={!query.trim() || loadingDetail}
                                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-amber-400 px-3.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/60 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {loadingDetail ? 'Loading…' : 'Open tracker'}
                                </button>
                            </form>
                        </div>
                    </header>

                    <div className="grid items-start gap-5 xl:grid-cols-[0.84fr_1.16fr]">
                        <motion.div
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="proposal-card h-fit p-4 md:p-5"
                        >
                            <div className="mb-4 flex items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-xl font-semibold text-white">Proposal history</h2>
                                </div>
                                {loadingList ? <Loader2 size={18} className="text-slate-300 animate-spin" /> : null}
                            </div>

                            {loadingList ? (
                                <div className="py-10 text-sm text-slate-400">Loading proposals…</div>
                            ) : proposals.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-white/10 bg-white/5 p-4">
                                    <p className="text-white font-medium">No submitted proposals yet.</p>
                                </div>
                            ) : (
                                <div className="max-h-[68vh] divide-y divide-white/10 overflow-auto border-y border-white/10 pr-1">
                                    {proposals.map((item) => {
                                        const isActive = selectedId === item.proposalId;
                                        return (
                                            <button
                                                key={item.proposalId}
                                                type="button"
                                                onClick={() => handleSelectProposal(item.proposalId)}
                                                className={`w-full border-l-2 px-3 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-300/60 ${
                                                    isActive
                                                        ? 'border-amber-300 bg-amber-300/10'
                                                        : 'border-transparent hover:border-amber-300/50 hover:bg-white/5'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-3">
                                                    <p className="font-mono text-xs text-slate-400">{item.proposalId}</p>
                                                    <span className="rounded-sm border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-200">
                                                        {item.status}
                                                    </span>
                                                </div>
                                                <p className="mt-1.5 line-clamp-1 text-sm font-semibold text-white">{item.title || 'Untitled Proposal'}</p>
                                                <p className="mt-1 text-xs text-slate-400">{item.projectType || 'Project'} · {formatManilaShortDate(item.submittedAt)}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="space-y-5"
                        >
                            {error ? (
                                <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-red-200">
                                    <div className="flex gap-3">
                                        <AlertCircle size={18} className="mt-0.5 shrink-0" />
                                        <div>
                                            <p className="font-semibold">Proposal lookup failed</p>
                                            <p className="text-sm text-red-100/80 mt-1">{error}</p>
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            {!proposal && !error ? (
                                <div className="proposal-card p-5">
                                    <p className="text-white font-medium">Select a proposal to view its tracker.</p>
                                </div>
                            ) : null}

                            {proposal ? (
                                <>
                                    <div className="proposal-card p-5 md:p-6">
                                        <div className="flex flex-wrap items-start justify-between gap-4">
                                            <div className="min-w-0">
                                                <p className="mb-1 font-mono text-xs text-slate-400">{proposal.proposalId}</p>
                                                <h2 className="text-2xl font-bold leading-tight text-white md:text-3xl">{proposal.title}</h2>
                                                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">{proposal.description}</p>
                                            </div>
                                            <span className="rounded-sm border border-amber-300/25 bg-amber-300/10 px-2.5 py-1 text-xs font-semibold text-amber-100">{proposal.status}</span>
                                        </div>

                                        <dl className="mt-5 grid gap-x-5 gap-y-4 border-y border-white/10 py-3 text-sm sm:grid-cols-2 xl:grid-cols-[1.1fr_0.7fr_1.8fr_1.2fr]">
                                            <div className="min-w-0">
                                                <dt className="mb-1 text-xs uppercase tracking-[0.12em] text-slate-400">Submitted</dt>
                                                <dd className="break-words font-medium text-white">{formatManilaDateTime(proposal.submittedAt)}</dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="mb-1 text-xs uppercase tracking-[0.12em] text-slate-400">Type</dt>
                                                <dd className="break-words font-medium text-white">{proposal.projectType || 'N/A'}</dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="mb-1 text-xs uppercase tracking-[0.12em] text-slate-400">Category</dt>
                                                <dd className="break-words font-medium text-white">{proposal.category || 'Uncategorized'}</dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="mb-1 text-xs uppercase tracking-[0.12em] text-slate-400">Reviewer</dt>
                                                <dd className="break-words font-medium text-white">{proposal.updatedBy || 'Awaiting assignment'}</dd>
                                            </div>
                                        </dl>

                                        <div className="mt-4 flex flex-wrap gap-2">
                                            {proposal.attachmentUrl ? (
                                                <a
                                                    href={proposal.attachmentUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-2 rounded-lg border border-sky-300/20 bg-sky-300/10 px-3.5 py-2 text-sm font-semibold text-sky-100 transition-colors hover:bg-sky-300/15 focus:outline-none focus:ring-2 focus:ring-sky-300/40"
                                                >
                                                    <FileText size={16} />
                                                    Open Submitted Document
                                                </a>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => handleSelectProposal(proposal.proposalId)}
                                                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                                            >
                                                Refresh Proposal
                                                <ChevronRight size={15} />
                                            </button>
                                        </div>

                                        <div className="mt-5">
                                            <Timeline status={proposal.status} />
                                        </div>
                                    </div>


                                    <div className="proposal-card p-5">
                                        <div className="mb-4 flex items-center justify-between gap-4">
                                            <div>
                                                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                                                    <MessageSquare size={16} className="text-amber-200" />
                                                    Discussion
                                                </h3>
                                            </div>
                                            {loadingComments ? <Loader2 size={18} className="text-slate-300 animate-spin" /> : null}
                                        </div>
                                        {threadError ? (
                                            <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-sm text-red-200">{threadError}</div>
                                        ) : null}

                                        {comments.length === 0 ? (
                                            <p className="text-sm text-slate-400 italic">No discussion entries yet.</p>
                                        ) : (
                                            <div className="mb-5 space-y-3">
                                                {comments.map((comment) => {
                                                    const isOfficial = comment.authorRole === 'OFFICER';
                                                    const isStatusUpdate = /^\[Official Status Update\]/i.test(comment.message);
                                                    if (isStatusUpdate) {
                                                        return (
                                                            <div key={comment.commentId} className="border-l-2 border-slate-500/50 bg-black/10 px-3 py-2 text-sm text-slate-300">
                                                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                                                                    <span className="font-semibold uppercase tracking-[0.1em]">Official status update</span>
                                                                    <span>{formatManilaDateTime(comment.timestamp)}</span>
                                                                </div>
                                                                <p className="mt-1 leading-5">{comment.message}</p>
                                                                {comment.attachmentUrl ? (
                                                                    <a
                                                                        href={comment.attachmentUrl}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-sky-200 hover:text-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-300/40"
                                                                    >
                                                                        <FileText size={13} />
                                                                        Open attachment
                                                                    </a>
                                                                ) : null}
                                                            </div>
                                                        );
                                                    }
                                                    return (
                                                        <div key={comment.commentId} className={`rounded-lg border p-3 ${
                                                            isOfficial
                                                                ? 'border-emerald-400/20 bg-emerald-400/10'
                                                                : 'border-white/10 bg-white/5'
                                                        }`}>
                                                            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-sm font-semibold text-white">
                                                                        {comment.authorName || (isOfficial ? 'OSR Officer' : 'Proposal Submitter')}
                                                                    </span>
                                                                    {isOfficial ? (
                                                                        <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-100">
                                                                            Official
                                                                        </span>
                                                                    ) : null}
                                                                </div>
                                                                <span className="text-xs text-slate-400">{formatManilaDateTime(comment.timestamp)}</span>
                                                            </div>
                                                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">{comment.message}</p>
                                                            {comment.attachmentUrl ? (
                                                                <a
                                                                    href={comment.attachmentUrl}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-sky-200 hover:text-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-300/40"
                                                                >
                                                                    <FileText size={14} />
                                                                    Open attachment
                                                                </a>
                                                            ) : null}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        <form onSubmit={handleCommentSubmit} className="space-y-3">
                                            <div>
                                                <label htmlFor="proposal-comment" className="block text-sm font-medium text-slate-200 mb-2">Reply</label>
                                                <textarea
                                                    id="proposal-comment"
                                                    value={message}
                                                    onChange={(event) => setMessage(event.target.value)}
                                                    placeholder="Write a reply or appeal."
                                                    rows={3}
                                                    className="w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-white outline-none focus:border-amber-300/30 focus:ring-2 focus:ring-amber-300/25"
                                                    disabled={posting}
                                                />
                                            </div>

                                            <div className="flex flex-col gap-3 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
                                                <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    className="hidden"
                                                    accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                                                    onChange={(event) => handleAttachmentChange(event.target.files?.[0] || null)}
                                                />
                                                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
                                                    <div className="min-w-0">
                                                        <p className="text-xs text-slate-400">Optional: PNG, JPG, PDF, DOC/DOCX up to 10MB</p>
                                                        {attachment ? (
                                                            <p className="mt-1 truncate text-xs text-amber-200">{attachment.name}</p>
                                                        ) : null}
                                                        {attachmentError ? (
                                                            <p className="mt-1 text-xs text-red-300">{attachmentError}</p>
                                                        ) : null}
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => fileInputRef.current?.click()}
                                                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                                                        >
                                                            <UploadCloud size={16} />
                                                            Choose File
                                                        </button>
                                                        {attachment ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setAttachment(null);
                                                                    setAttachmentError('');
                                                                    if (fileInputRef.current) {
                                                                        fileInputRef.current.value = '';
                                                                    }
                                                                }}
                                                                className="h-9 rounded-lg border border-red-400/20 bg-red-400/10 px-3 text-sm font-semibold text-red-100 transition-colors hover:bg-red-400/15 focus:outline-none focus:ring-2 focus:ring-red-300/50"
                                                            >
                                                                Remove
                                                            </button>
                                                        ) : null}
                                                    </div>
                                                </div>

                                                <button
                                                    type="submit"
                                                    disabled={posting || !message.trim()}
                                                    className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-3.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/60 disabled:cursor-not-allowed disabled:opacity-60"
                                                >
                                                    {posting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                                                    {posting ? 'Sending…' : 'Send reply'}
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </>
                            ) : null}
                        </motion.div>
                    </div>
                </div>
            </section>
            <NoncedStyle css={`
                .proposal-shell {
                    background: linear-gradient(135deg, #102845 0%, #1c436c 45%, #245f82 100%);
                    background-image:
                        radial-gradient(90% 100% at 8% 12%, rgba(244, 192, 82, 0.18) 0%, rgba(244, 192, 82, 0) 48%),
                        radial-gradient(120% 120% at 92% 12%, rgba(94, 184, 255, 0.18) 0%, rgba(94, 184, 255, 0) 52%),
                        linear-gradient(135deg, #102845 0%, #1c436c 45%, #245f82 100%);
                    color: #e2e8f0;
                }

                .proposal-shell::before {
                    content: '';
                    position: absolute;
                    inset: 0;
                    background: radial-gradient(circle at top, rgba(255,255,255,0.03) 0%, transparent 100%);
                    pointer-events: none;
                    z-index: 1;
                }

                .proposal-noise {
                    position: absolute;
                    inset: 0;
                    background-image: radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px);
                    background-size: 30px 30px;
                    opacity: 0.2;
                    mask-image: linear-gradient(to bottom, black 55%, transparent 100%);
                    pointer-events: none;
                    z-index: 2;
                }

                .proposal-card {
                    position: relative;
                    border-radius: 1rem;
                    background: linear-gradient(145deg, rgba(12, 22, 36, 0.42), rgba(11, 20, 34, 0.62));
                    border: 1px solid rgba(255, 255, 255, 0.08);
                    box-shadow: 0 20px 50px rgba(4, 10, 22, 0.26);
                    backdrop-filter: blur(18px);
                    -webkit-backdrop-filter: blur(18px);
                }
            `} />
        </div>
    );
}
