import Link from 'next/link';
import Image from 'next/image';
import { Scale, Megaphone, Heart } from 'lucide-react';
import BackLink from '@/components/BackLink';
import OSRAnnouncementsSection from '@/components/OSRAnnouncementsSection';
import { getOSRAnnouncementSlides } from '@/lib/osr-announcements';

const pillars = [
    {
        icon: Megaphone,
        title: 'Advocacy',
        desc: 'Championing student welfare through policy recommendations to the Board of Regents.',
    },
    {
        icon: Scale,
        title: 'Representation',
        desc: 'Serving as the official voice of more than 20,000 Rizalians in university governance.',
    },
    {
        icon: Heart,
        title: 'Inclusivity',
        desc: 'Ensuring every Rizaliano is represented through inclusive programs, accessible services, and student-centered governance.',
    },
];

export async function OSRLanding() {
    const contentSlides = await getOSRAnnouncementSlides();

    return (
        <>
            <section className="osr-hero-section">
                <div className="osr-hero-photo" aria-hidden="true" />
                <div className="osr-hero-texture" aria-hidden="true" />
                <div className="absolute inset-0 pointer-events-none">
                    <div className="hero-dot-grid" />
                </div>
                <div className="container-main relative z-10 py-20 md:py-28">
                    <BackLink href="/student-government" label="Back to Student Government" className="mb-8 text-white/80 hover:text-white transition-colors mx-auto md:mx-0" />
                    <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1.2fr)_auto] md:gap-10">
                        <div className="osr-hero-copy text-center md:text-left">
                            <div className="mb-6 flex flex-col items-center gap-2 text-center md:items-start md:text-left">
                                <div className="flex items-center gap-3" aria-hidden="true">
                                    <span className="h-px w-10 bg-gradient-to-r from-transparent via-[rgba(247,217,150,0.82)] to-[rgba(247,217,150,0)]" />
                                    <span className="h-2 w-2 rotate-45 border border-sky-300/70 bg-sky-300/15" />
                                    <span className="h-px w-14 bg-gradient-to-r from-[rgba(125,211,252,0.78)] to-transparent" />
                                </div>
                                <span className="text-[0.72rem] font-bold uppercase tracking-[0.28em] text-[rgba(247,217,150,0.92)]">
                                    Office of the Student Regent
                                </span>
                            </div>
                            <h1 className="mb-5 text-3xl md:text-5xl font-bold tracking-tight text-white">
                                The Voice of Every Rizaliano
                            </h1>
                            <p className="mb-8 max-w-xl text-lg text-white/70">
                                The OSR represents the student body in the Board of Regents, advocating for student rights, welfare,
                                and academic interests at the highest level of university governance.
                            </p>
                            <div className="flex flex-wrap justify-center gap-4 md:justify-start">
                                <Link href="/student-government" className="btn-primary text-base no-underline">
                                    Student Government Hub
                                </Link>
                                <Link href="/directory" className="btn-secondary text-base no-underline">
                                    Meet the Team
                                </Link>
                                <Link href="/services" className="btn-secondary text-base no-underline">
                                    File a Concern
                                </Link>
                            </div>
                        </div>
                        <div className="osr-hero-logo-wrap">
                            <div className="relative h-44 w-44 md:h-56 md:w-56">
                                <div className="osr-logo-glow absolute inset-[-6px] rounded-full opacity-25 blur-xl pointer-events-none" />
                                <Image
                                    src="/images/OSR_LOGO.jpg"
                                    alt="Office of the Student Regent Logo"
                                    fill
                                    sizes="(max-width: 768px) 176px, 224px"
                                    className="object-contain rounded-full osr-logo-shadow"
                                    priority
                                />
                            </div>
                        </div>
                    </div>
                </div>
                <div className="osr-divider-gradient h-1" />
            </section>

            <section className="portal-section-dark section">
                <div className="portal-noise-overlay" aria-hidden="true" />
                <div className="container-main relative z-10">
                    <div className="osr-principle-grid">
                        <article className="osr-principle-card" data-tone="gold">
                            <span className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">Mission</span>
                            <h2 className="mt-0 text-xl font-bold leading-tight text-white md:text-2xl">Advocate student interests at the regent level.</h2>
                            <p className="osr-principle-copy">
                                The office brings student concerns into university governance, turns campus sentiment into formal policy input,
                                and keeps representation connected to real student needs.
                            </p>
                        </article>
                        <article className="osr-principle-card" data-tone="sky">
                            <span className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">Vision</span>
                            <h2 className="mt-0 text-xl font-bold leading-tight text-white md:text-2xl">A responsive and accountable governance channel.</h2>
                            <p className="osr-principle-copy">
                                The goal is practical representation: visible advocacy, transparent updates, and a direct line between the
                                student body and the university&apos;s highest governing board.
                            </p>
                        </article>
                    </div>
                </div>
            </section>

            <section className="portal-section-slate section">
                <div className="portal-noise-overlay" aria-hidden="true" />
                <div className="container-main relative z-10">
                    <div className="max-w-2xl">
                        <span className="portal-kicker">Core Mandate</span>
                        <h2 className="mt-4 text-3xl font-bold text-white md:text-4xl">What the office is expected to do</h2>
                    </div>
                    <div className="osr-mandate-grid">
                        {pillars.map((pillar) => (
                            <article key={pillar.title} className="osr-mandate-card">
                                <div className="osr-mandate-icon">
                                    <pillar.icon size={30} />
                                </div>
                                <h3 className="osr-mandate-title">{pillar.title}</h3>
                                <p className="osr-mandate-copy">{pillar.desc}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <OSRAnnouncementsSection slides={contentSlides} />
        </>
    );
}
