export function VeltrixMark({ className = 'h-6 w-6' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.5 5.5H9.5L19 22.22L16 27.5L3.5 5.5Z" fill="currentColor" />
      <path d="M22.5 5.5H28.5L20.3 19.93L17.3 14.65L22.5 5.5Z" fill="currentColor" />
    </svg>
  );
}

const SIZE_CONFIG = {
  xs: {
    mark: 'h-4 w-4',
    frame: 'h-7 w-7 rounded-lg',
    gap: 'gap-2',
    wordmark: 'text-xs font-semibold tracking-[0.18em]',
    tagline: 'text-[10px]',
  },
  sm: {
    mark: 'h-4 w-4',
    frame: 'h-8 w-8 rounded-lg',
    gap: 'gap-2.5',
    wordmark: 'text-sm font-semibold tracking-[0.2em]',
    tagline: 'text-[11px]',
  },
  md: {
    mark: 'h-5 w-5',
    frame: 'h-9 w-9 rounded-lg',
    gap: 'gap-2.5',
    wordmark: 'text-[15px] font-semibold tracking-[0.2em]',
    tagline: 'text-[11px]',
  },
  lg: {
    mark: 'h-6 w-6',
    frame: 'h-11 w-11 rounded-xl',
    gap: 'gap-3',
    wordmark: 'text-lg font-semibold tracking-[0.22em]',
    tagline: 'text-xs',
  },
  xl: {
    mark: 'h-7 w-7',
    frame: 'h-13 w-13 rounded-xl',
    gap: 'gap-3.5',
    wordmark: 'text-2xl font-semibold tracking-[0.22em]',
    tagline: 'text-[13px]',
  },
};

export function VeltrixLogo({
  variant = 'wordmark',
  size = 'md',
  framed = false,
  showTagline = false,
  tagline = 'Intelligence Without Limits.',
  className = '',
  markClassName = '',
  textClassName = '',
}) {
  const cfg = SIZE_CONFIG[size] || SIZE_CONFIG.md;

  const markElement = framed ? (
    <span
      className={`inline-flex shrink-0 items-center justify-center border border-[#262626] bg-[#000000] text-[#FFFFFF] ${cfg.frame} ${markClassName}`}
    >
      <VeltrixMark className={cfg.mark} />
    </span>
  ) : (
    <VeltrixMark className={`shrink-0 text-[var(--veltrix-text)] ${cfg.mark} ${markClassName}`} />
  );

  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        {markElement}
      </span>
    );
  }

  if (variant === 'stacked') {
    return (
      <div className={`inline-flex flex-col items-center text-center ${cfg.gap} ${className}`}>
        {markElement}
        <div className="flex flex-col items-center">
          <span
            className={`font-heading uppercase text-[var(--veltrix-text)] leading-none select-none ${cfg.wordmark} ${textClassName}`}
          >
            VELTRIX
          </span>
          {showTagline && (
            <span className={`mt-2 font-normal text-[var(--veltrix-text-secondary)] ${cfg.tagline}`}>
              {tagline}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center ${cfg.gap} ${className}`}>
      {markElement}
      <div className="flex flex-col leading-none">
        <span
          className={`font-heading uppercase text-[var(--veltrix-text)] select-none ${cfg.wordmark} ${textClassName}`}
        >
          VELTRIX
        </span>
        {showTagline && (
          <span className={`mt-1 font-normal text-[var(--veltrix-text-secondary)] leading-tight ${cfg.tagline}`}>
            {tagline}
          </span>
        )}
      </div>
    </div>
  );
}
