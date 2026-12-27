/** The wordmark. White and red, so place it on a dark (ink) surface. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-on-dark">
      <svg viewBox="5 5 22 22" aria-hidden="true" className="size-6" fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 7h7v7M14 25H7v-7" stroke="currentColor" />
        <path d="m24 8-6.500 6.500M8 24l6.500-6.500" className="stroke-brand-bright" />
      </svg>
      {/* One label, so screen readers don't read the two colors as two words. */}
      <span role="img" aria-label="Resizer">
        Resiz<span className="text-brand-bright">er</span>
      </span>
    </span>
  );
}
