export default function AlphaTestingNotice() {
    return (
        <aside
            aria-label="Alpha closed testing notice"
            className="border-b border-red-300/40 bg-red-950/75 text-red-50 shadow-[0_10px_24px_-20px_rgba(127,29,29,0.9)]"
        >
            <div className="container-main flex items-center gap-2 py-1.5 text-xs leading-5 sm:text-sm">
                <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-red-300 shadow-[0_0_0_3px_rgba(248,113,113,0.14)]"
                />
                <p>
                    <span className="font-semibold text-red-100">Alpha preview:</span>{' '}
                    Report issues to{' '}
                    <a
                        href="mailto:2023-100433@rtu.edu.ph"
                        className="font-semibold text-white underline decoration-red-300/80 underline-offset-4 transition-colors hover:text-red-200"
                    >
                        2023-100433@rtu.edu.ph
                    </a>
                </p>
            </div>
        </aside>
    );
}
