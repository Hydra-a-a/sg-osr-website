'use client';

import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useEffect, useState, useRef } from 'react';
import { NoncedStyle } from '@/components/CspNonceProvider';
import { clearDraft, getOrCreateIdempotencyKey, readDraft, resetIdempotencyKey, writeDraft } from '@/lib/draft-storage';
import {
    ArrowLeft, FileText, CheckCircle,
    Users, Send, UploadCloud, AlertCircle, ArrowRight, ChevronDown, Search
} from 'lucide-react';



const UN_SDGS = [
    'No Poverty',
    'Zero Hunger',
    'Good Health and Well-being',
    'Quality Education',
    'Gender Equality',
    'Clean Water and Sanitation',
    'Affordable and Clean Energy',
    'Decent Work and Economic Growth',
    'Industry, Innovation and Infrastructure',
    'Reduced Inequality',
    'Sustainable Cities and Communities',
    'Responsible Consumption and Production',
    'Climate Action',
    'Life Below Water',
    'Life on Land',
    'Peace and Justice Strong Institutions',
    'Partnerships to achieve the Goal'
] as const;

const ACCESS_TOKEN_STORAGE_KEY = 'osr_proposal_access_tokens';
const PROPOSAL_DRAFT_KEY = 'osr:draft:proposal:v1';
const PROPOSAL_IDEMPOTENCY_KEY = 'osr:idempotency:proposal:v1';
const PROPOSAL_DRAFT_VERSION = 1;

type ProposalDraft = { title: string; categories: string[]; projectType: string; description: string };

function saveStoredAccessToken(proposalId: string, accessToken: string): void {
    const normalizedProposalId = String(proposalId || '').trim().toUpperCase();
    const normalizedToken = String(accessToken || '').trim();
    if (!normalizedProposalId || !normalizedToken) {
        return;
    }

    try {
        const raw = sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
        const existing = raw ? (JSON.parse(raw) as Record<string, string>) : {};
        existing[normalizedProposalId] = normalizedToken;
        sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, JSON.stringify(existing));
    } catch {
    }
}

export default function ProposalsPage() {
    const { data: session } = useSession();
    const userRole = session?.user?.role ?? 'student';

    const [title, setTitle] = useState('');
    const [categories, setCategories] = useState<string[]>([]);
    const [projectType, setProjectType] = useState('');
    const [description, setDescription] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submittedProposalId, setSubmittedProposalId] = useState('');
    const [submittedAccessToken, setSubmittedAccessToken] = useState('');
    const draftRestoredRef = useRef(false);
    const idempotencyKeyRef = useRef<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const draft = readDraft<ProposalDraft>(PROPOSAL_DRAFT_KEY, PROPOSAL_DRAFT_VERSION);
        const restoreTimer = window.setTimeout(() => {
            if (draft) {
                setTitle(typeof draft.title === 'string' ? draft.title : '');
                setCategories(Array.isArray(draft.categories) ? draft.categories.filter((item): item is string => typeof item === 'string') : []);
                setProjectType(typeof draft.projectType === 'string' ? draft.projectType : '');
                setDescription(typeof draft.description === 'string' ? draft.description : '');
            }
            draftRestoredRef.current = true;
        }, 0);
        return () => window.clearTimeout(restoreTimer);
    }, []);

    useEffect(() => {
        if (!draftRestoredRef.current) return;
        const timeout = window.setTimeout(() => {
            writeDraft<ProposalDraft>(PROPOSAL_DRAFT_KEY, PROPOSAL_DRAFT_VERSION, { title, categories, projectType, description });
        }, 250);
        return () => window.clearTimeout(timeout);
    }, [categories, description, projectType, title]);

    const getSubmissionKey = () => {
        if (!idempotencyKeyRef.current) {
            idempotencyKeyRef.current = getOrCreateIdempotencyKey(PROPOSAL_IDEMPOTENCY_KEY);
        }
        return idempotencyKeyRef.current;
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {      
        if (e.target.files && e.target.files[0]) {
            const selectedFile = e.target.files[0];
            if (selectedFile.size > 10 * 1024 * 1024) {
                setError("File is too large. Maximum size is 10MB.");
                return;
            }
            setFile(selectedFile);
            setError(null);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!title || categories.length === 0 || !projectType || !description || !file) {
            setError("Please fill out all fields, select at least one SDG, and attach a proposal document.");
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('title', title);
            formData.append('category', categories.join(', '));
            formData.append('projectType', projectType);
            formData.append('description', description);
            formData.append('attachment', file);

            const res = await fetch('/api/proposals', {
                method: 'POST',
                headers: { 'Idempotency-Key': getSubmissionKey() },
                body: formData,
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                throw new Error(data.error || 'Failed to submit proposal.');    
            }

            setSubmittedProposalId(typeof data.proposalId === 'string' ? data.proposalId : '');
            setSubmittedAccessToken(typeof data.trackingAccessToken === 'string' ? data.trackingAccessToken : '');
            if (typeof data.proposalId === 'string' && typeof data.trackingAccessToken === 'string') {
                saveStoredAccessToken(data.proposalId, data.trackingAccessToken);
            }
            setIsSuccess(true);
            setTitle('');
            setCategories([]);
            setProjectType('');
            setDescription('');
            setFile(null);
            clearDraft(PROPOSAL_DRAFT_KEY);
            idempotencyKeyRef.current = resetIdempotencyKey(PROPOSAL_IDEMPOTENCY_KEY);
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSuccess) {
        return (
            <div className={`services-shell relative overflow-hidden`}>
                <div className="services-noise" aria-hidden="true" />
                <section className="relative z-10 min-h-[80vh] flex items-center justify-center p-6">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="services-card max-w-xl w-full p-10 flex flex-col items-center text-center"
                    >
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-400/20 to-emerald-500/5 border border-emerald-500/20 flex items-center justify-center mb-6 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),_0_4px_24px_rgba(16,185,129,0.1)]">
                            <CheckCircle size={36} className="text-emerald-400" />
                        </div>
                        <h2 className={`text-3xl font-bold text-white mb-4`}>Proposal Submitted!</h2>
                        <p className="text-slate-300 mb-8 leading-relaxed text-sm md:text-base">        
                            Your project proposal has been successfully logged and sent to the committee for review. We will reach out to you at your active RTU email address regarding the status of your proposal.
                        </p>
                        {submittedProposalId ? (
                            <div className="w-full max-w-sm rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-100 px-4 py-3 text-sm mb-4">
                                Tracker ID: <span className="font-mono font-semibold">{submittedProposalId}</span>
                            </div>
                        ) : null}
                        {submittedProposalId ? (
                            <Link
                                href={`/services/proposals/track?id=${encodeURIComponent(submittedProposalId)}${submittedAccessToken ? `&access=${encodeURIComponent(submittedAccessToken)}` : ''}`}
                                className="w-full max-w-sm py-3.5 px-6 rounded-xl font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-lg shadow-amber-500/10 transition-all flex justify-center items-center gap-2 mb-4"
                            >
                                Open Proposal Tracker <ArrowRight size={18} />
                            </Link>
                        ) : null}
                        <button
                            onClick={() => {
                                setIsSuccess(false);
                                setSubmittedProposalId('');
                                setSubmittedAccessToken('');
                            }}
                            className="w-full max-w-sm py-3.5 px-6 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 border border-blue-400/20 shadow-lg shadow-blue-500/20 transition-all flex justify-center items-center gap-2 mb-4"
                        >
                            Submit Another Proposal <ArrowRight size={18} />
                        </button>
                        <Link href="/services" className="text-sm font-medium text-blue-300 hover:text-blue-200 transition-colors inline-flex items-center gap-1.5 pt-2">
                            <ArrowLeft size={14} /> Return to Services Hub
                        </Link>
                    </motion.div>
                </section>

                <NoncedStyle css={getStyles()} />
            </div>
        );
    }

    return (
        <div className={`services-shell relative overflow-hidden`}>
            <div className="services-noise" aria-hidden="true" />

            <section className="relative z-10 mx-auto max-w-7xl px-4 pb-4 pt-6 sm:px-6 lg:px-8">
                <header className="mb-6 flex flex-col gap-4 border-b border-white/10 pb-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-white md:text-[32px]">
                            Project Proposals
                        </h1>
                        <p className="mt-1 text-sm text-slate-200">
                            Submit a project proposal for Student Council review.
                        </p>
                    </div>

                    <Link
                        href="/services/proposals/track"
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/10 px-4 text-sm font-semibold text-amber-100 transition-colors hover:bg-amber-400/15 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                    >
                        <Search size={16} />
                        Track Submitted Proposals
                    </Link>
                </header>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,0.85fr)]">
                    {/* Submission Form */}
                    <div className="min-w-0">
                        <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: "easeOut" }}
                            className="services-command-deck p-5 md:p-6"
                        >
                            {error && (
                                <motion.div 
                                    initial={{ opacity: 0, height: 0 }} 
                                    animate={{ opacity: 1, height: 'auto' }} 
                                    className="mb-5 flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3"
                                >
                                    <AlertCircle className="text-red-400 mt-0.5 flex-shrink-0" size={18} />
                                    <p className="text-sm text-red-200">{error}</p>
                                </motion.div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div>
                                    <label htmlFor="title" className="block text-sm font-semibold text-slate-200 mb-2">Project Title</label>
                                    <input
                                        id="title"
                                        type="text"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="e.g. Annual Student Leadership Seminar"
                                        className="h-10 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-sm font-medium text-white placeholder-slate-500 transition-colors focus:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                        required
                                    />
                                </div>

                                <div>
                                    <label htmlFor="projectType" className="block text-sm font-semibold text-slate-200 mb-2">Project Type</label>
                                    <div className="relative">
                                        <select
                                            id="projectType"
                                            value={projectType}
                                            onChange={(e) => setProjectType(e.target.value)}
                                            className="h-10 w-full appearance-none rounded-lg border border-white/10 bg-black/20 px-3 pr-10 text-sm font-medium text-white transition-colors focus:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                            required
                                        >
                                            <option value="" disabled className="bg-slate-800">Select Project Type...</option>
                                            <option value="Academic" className="bg-slate-800">Academic</option>
                                            <option value="Non-Academic" className="bg-slate-800">Non-Academic</option>
                                        </select>
                                        <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
                                            <ChevronDown size={16} />
                                        </div>
                                    </div>
                                </div>

                                <fieldset>
                                    <legend className="text-sm font-semibold text-slate-200">Project Category (UN SDGs)</legend>
                                    <p className={`mt-1 text-xs ${categories.length === 0 ? 'font-medium text-amber-400/80' : 'text-slate-400'}`}>Select at least one SDG</p>
                                    <div className="classic-scrollbar mt-2 grid max-h-56 grid-cols-1 gap-x-3 gap-y-1 overflow-y-auto rounded-lg border border-white/10 bg-black/20 p-2 sm:grid-cols-2">
                                        {UN_SDGS.map(sdg => (
                                            <label key={sdg} className="group flex cursor-pointer items-start gap-2 rounded-md p-1.5 transition-colors hover:bg-white/5">
                                                <div className="relative mt-0.5 flex shrink-0 items-center justify-center">
                                                    <input
                                                        type="checkbox" 
                                                        className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-white/20 bg-white/5 transition-colors checked:border-blue-500 checked:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                                        checked={categories.includes(sdg)}
                                                        onChange={(e) => {
                                                            if (e.target.checked) {
                                                                setCategories(prev => [...prev, sdg]);
                                                            } else {    
                                                                setCategories(prev => prev.filter(c => c !== sdg));
                                                            }
                                                        }}
                                                    />
                                                    <CheckCircle size={11} className="pointer-events-none absolute text-white opacity-0 transition-opacity peer-checked:opacity-100" />
                                                </div>
                                                <span className="pt-0.5 text-xs leading-snug text-slate-300 transition-colors group-hover:text-white">
                                                    {sdg}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>

                                <div>
                                    <label htmlFor="description" className="block text-sm font-semibold text-slate-200 mb-2">Executive Summary</label>
                                    <textarea
                                        id="description"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="Provide a brief, comprehensive summary of the project goals, target audience, and expected impact..."
                                        rows={4}
                                        className="w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-sm font-medium text-white placeholder-slate-500 transition-colors focus:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-slate-200 mb-2">Upload Proposal Document (PDF)</label>
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-3 py-2.5 transition-colors ${
                                            file ? 'border-blue-500/50 bg-blue-500/5' : 'border-white/10 bg-black/20 hover:border-white/20 hover:bg-white/5'
                                        }`}
                                    >
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            onChange={handleFileChange}
                                            accept="application/pdf"
                                            className="hidden"
                                        />
                                        <div className="flex min-w-0 items-center gap-3 text-left">
                                            {file ? (
                                                <>
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-500/20 text-blue-400">
                                                        <FileText size={18} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-medium text-blue-300">{file.name}</p>
                                                        <p className="mt-0.5 text-xs text-blue-400/60">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/5 text-slate-400">
                                                        <UploadCloud size={18} />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-medium text-slate-200">Select a proposal PDF</p>
                                                        <p className="mt-0.5 text-xs text-slate-500">PDF only, up to 10MB</p>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        {file ? <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setFile(null);
                                                if (fileInputRef.current) fileInputRef.current.value = '';
                                            }}
                                            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400/40"
                                        >
                                            Remove
                                        </button> : null}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="max-w-md text-xs leading-5 text-slate-400">Drafts auto-save locally in this tab for 2 hours. Attachments and tracking credentials are not saved.</p>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white transition-colors ${
                                            isSubmitting 
                                                ? 'bg-blue-600/50 cursor-not-allowed border border-blue-500/20' 
                                                : 'border border-blue-400/20 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/50'
                                        }`}
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                <span>Submitting...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send size={18} />
                                                <span>Submit Official Proposal</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>

                    <aside className="space-y-4" aria-label="Proposal guidance">
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.35, delay: 0.1 }}
                            className="services-process-rail p-5 md:p-6"
                        >
                            <h2 className="flex items-center gap-2 border-b border-white/10 pb-3 text-base font-semibold text-white">
                                <Users size={18} className="text-blue-400" /> Before you submit
                            </h2>
                            <ol className="divide-y divide-white/10 text-sm">
                                <li className="py-3 first:pt-4">
                                    <p className="font-semibold text-white">SDG alignment</p>
                                    <p className="mt-1 leading-5 text-slate-400">Choose one or more goals your project directly supports.</p>
                                </li>
                                <li className="py-3">
                                    <p className="font-semibold text-white">Executive summary</p>
                                    <p className="mt-1 leading-5 text-slate-400">State the scope, audience, and intended impact clearly.</p>
                                </li>
                                <li className="pb-0 pt-3">
                                    <p className="font-semibold text-white">PDF document</p>
                                    <p className="mt-1 leading-5 text-slate-400">Include required letterhead and signatures in one complete PDF.</p>
                                </li>
                            </ol>
                        </motion.div>
                    </aside>
                </div>
            </section>

            <NoncedStyle css={getStyles()} />
        </div>
    );
}

function getStyles() {
    return `
        /* Custom scrollbar for SDGs list */
        .classic-scrollbar::-webkit-scrollbar {
            width: 6px;
        }
        .classic-scrollbar::-webkit-scrollbar-track {
            background: rgba(255, 255, 255, 0.02);
            border-radius: 8px;
        }
        .classic-scrollbar::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 8px;
        }
        .classic-scrollbar::-webkit-scrollbar-thumb:hover {
            background: rgba(255, 255, 255, 0.2);
        }

        .services-shell {
            background: linear-gradient(130deg, #1a3352 0%, #234874 48%, #3e6596 100%);
            background-image:
                radial-gradient(130% 120% at 8% 12%, rgba(232, 207, 146, 0.18) 0%, rgba(232, 207, 146, 0) 52%),
                radial-gradient(140% 120% at 92% 8%, rgba(87, 131, 186, 0.28) 0%, rgba(87, 131, 186, 0) 58%),
                linear-gradient(130deg, #1a3352 0%, #234874 48%, #3e6596 100%);
            color: #e2e8f0;
            min-height: 100vh;
        }

        .services-shell::before {
            content: '';
            position: absolute;
            inset: 0;
            background: radial-gradient(circle at top, rgba(255,255,255,0.02) 0%, transparent 100%);
            pointer-events: none;
            z-index: 1;
        }

        .services-noise {
            position: absolute;
            inset: 0;
            background-image: radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px);
            background-size: 32px 32px;
            opacity: 0.2;
            mask-image: linear-gradient(to bottom, black 40%, transparent 100%);
            pointer-events: none;
            z-index: 2;
        }

        .services-card {
            position: relative;
            border-radius: 1.5rem;
            background: linear-gradient(145deg, rgba(20, 35, 60, 0.3), rgba(10, 20, 36, 0.5));
            border: 1px solid rgba(255, 255, 255, 0.05);
            box-shadow: 0 4px 24px rgba(0, 0, 0, 0.2);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s cubic-bezier(0.16, 1, 0.3, 1), background 0.4s ease, border-color 0.4s ease;
            overflow: hidden;
        }

        .services-card::before {
            content: '';
            position: absolute;
            inset: 0;
            background: radial-gradient(800px circle at var(--mouse-x) var(--mouse-y), rgba(255,255,255,0.06), transparent 40%);
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.5s ease;
        }

        .services-card:hover {
            transform: translateY(-2px);
            border-color: rgba(255, 255, 255, 0.15);
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
        }

        .services-command-deck {
            position: relative;
            border-radius: 1.5rem;
            border: 1px solid rgba(125, 211, 252, 0.28);
            background:
                radial-gradient(120% 130% at 0% 0%, rgba(125, 211, 252, 0.15) 0%, transparent 55%),
                linear-gradient(150deg, rgba(9, 20, 36, 0.82), rgba(13, 30, 52, 0.72));
            box-shadow: 0 20px 40px -30px rgba(8, 47, 73, 0.8);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
        }

        .services-process-rail {
            position: relative;
            border-radius: 1.25rem;
            border: 1px solid rgba(147, 197, 253, 0.24);
            background:
                linear-gradient(180deg, rgba(10, 21, 37, 0.84), rgba(12, 25, 43, 0.8));
            box-shadow: 0 16px 36px -30px rgba(15, 23, 42, 0.9);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
        }
    `;
}

