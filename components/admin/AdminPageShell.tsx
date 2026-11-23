import type { ReactNode } from 'react';

type AdminPageShellProps = {
    title: string;
    children: ReactNode;
    actions?: ReactNode;
};

type AdminPanelProps = {
    children: ReactNode;
    className?: string;
    as?: 'div' | 'section' | 'article';
    ariaLabelledBy?: string;
};

type AdminNoticeProps = {
    children: ReactNode;
    tone?: 'info' | 'success' | 'warning' | 'danger';
    role?: 'alert' | 'status';
};

function cx(...classes: Array<string | false | null | undefined>): string {
    return classes.filter(Boolean).join(' ');
}

const noticeTones = {
    info: 'border-sky-300/25 bg-sky-300/10 text-sky-100',
    success: 'border-emerald-300/25 bg-emerald-300/10 text-emerald-100',
    warning: 'border-amber-300/25 bg-amber-300/10 text-amber-100',
    danger: 'border-red-300/25 bg-red-300/10 text-red-100',
} as const;

export function AdminPageShell({
    title,
    children,
    actions,
}: AdminPageShellProps) {
    return (
        <section className="min-w-0 text-slate-100">
            <div className="mx-auto max-w-[1600px]">
                    <header className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
                        <div className="max-w-3xl">
                            <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-white md:text-3xl">{title}</h1>
                        </div>
                        {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
                    </header>

                    {children}
            </div>
        </section>
    );
}

export function AdminPanel({ children, className, as = 'section', ariaLabelledBy }: AdminPanelProps) {
    const Tag = as;
    return (
        <Tag aria-labelledby={ariaLabelledBy} className={cx('rounded-md border border-white/10 bg-slate-900/40', className)}>
            {children}
        </Tag>
    );
}

export function AdminNotice({ children, tone = 'info', role = 'status' }: AdminNoticeProps) {
    return (
        <div className={cx('rounded-md border px-4 py-3 text-sm leading-relaxed', noticeTones[tone])} role={role}>
            {children}
        </div>
    );
}

export function AdminActionButton({
    children,
    className,
    disabled,
    onClick,
    type = 'button',
}: {
    children: ReactNode;
    className?: string;
    disabled?: boolean;
    onClick?: () => void;
    type?: 'button' | 'submit';
}) {
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={cx(
                'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-amber-100/50 bg-amber-200 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950',
                className,
            )}
        >
            {children}
        </button>
    );
}
