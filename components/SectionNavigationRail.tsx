'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Compass } from 'lucide-react';
import {
    buildNavigationBreadcrumbs,
    shouldShowNavigationRail,
} from '@/lib/navigation-rail';

export default function SectionNavigationRail() {
    const pathname = usePathname() || '';

    if (!shouldShowNavigationRail(pathname)) {
        return null;
    }

    const breadcrumbs = buildNavigationBreadcrumbs(pathname);

    if (breadcrumbs.length === 0) {
        return null;
    }

    return (
        <section className="border-b border-slate-800/70 bg-slate-950/80 text-xs text-slate-400 backdrop-blur">
            <div className="container-main py-3">
                <div className="flex flex-col gap-3 md:items-start items-center text-center md:text-left">
                    {breadcrumbs.length > 0 ? (
                        <nav
                            aria-label="Breadcrumb"
                            className="max-w-full overflow-x-auto"
                        >
                            <ol className="flex min-w-0 flex-wrap items-center justify-center gap-1.5 gap-y-1 text-xs text-slate-400 md:justify-start">
                                {breadcrumbs.map((crumb, index) => {
                                    const isCurrent = index === breadcrumbs.length - 1;

                                    return (
                                        <li key={crumb.href} className="flex items-center gap-1.5">
                                            {index > 0 ? <ChevronRight size={14} className="text-slate-600" aria-hidden="true" /> : null}
                                            {isCurrent ? (
                                                <span aria-current="page" className="font-semibold text-slate-200">
                                                    {crumb.label}
                                                </span>
                                            ) : (
                                                <Link
                                                    href={crumb.href}
                                                    className="rounded-md px-2 py-1 transition-colors hover:text-amber-400"
                                                >
                                                    {crumb.label}
                                                </Link>
                                            )}
                                        </li>
                                    );
                                })}
                            </ol>
                        </nav>
                    ) : null}

                </div>
            </div>
        </section>
    );
}
