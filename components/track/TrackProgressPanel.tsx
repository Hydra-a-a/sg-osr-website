'use client';

import { CheckCircle2, Clock3, Sparkles } from 'lucide-react';
import type { TrackStep } from '@/components/track/types';

interface TrackProgressPanelProps {
    status: string;
    steps: TrackStep[];
}

export function TrackProgressPanel({ status, steps }: TrackProgressPanelProps) {
    const currentIndex = Math.max(0, steps.findLastIndex((step) => step.activeFor.includes(status)));

    return (
        <section className="border-t border-white/10 pt-4" aria-labelledby="ticket-progress-title">
            <h3 id="ticket-progress-title" className="sr-only">Resolution progress</h3>
            <ol className="relative grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 sm:before:absolute sm:before:left-[9%] sm:before:right-[9%] sm:before:top-4 sm:before:h-px sm:before:bg-white/10 sm:before:content-['']">
                {steps.map((step, index) => {
                    const isComplete = index < currentIndex;
                    const isCurrent = index === currentIndex;
                    const isFuture = index > currentIndex;

                    return (
                        <li key={step.label} className="relative flex min-w-0 items-center gap-2 sm:block sm:text-center">
                            <div
                                className={[
                                    'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border sm:mx-auto',
                                    isComplete ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200' : '',
                                    isCurrent ? 'border-sky-300/30 bg-sky-300/10 text-sky-200' : '',
                                    isFuture ? 'border-white/10 bg-[#173252] text-slate-500' : '',
                                ].join(' ')}
                            >
                                {isComplete ? <CheckCircle2 size={15} /> : isCurrent ? <Sparkles size={15} /> : <Clock3 size={15} />}
                            </div>
                            <p className={`min-w-0 text-xs font-semibold sm:mt-2 ${isFuture ? 'text-slate-400' : 'text-white'}`}>{step.label}</p>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
