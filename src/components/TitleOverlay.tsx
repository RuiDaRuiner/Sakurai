interface TitleOverlayProps {
  bestScore: number;
  onStart: () => void;
}

export function TitleOverlay({ bestScore, onStart }: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 md:p-14">
      {/* Upper-left negative space region over calm twilight sky */}
      <div className="flex max-w-xl flex-col items-start pt-4 sm:pt-8 md:pl-4">
        {/* Custom inline SVG crest lockup: vermilion sun seal + katana silhouette */}
        <svg
          viewBox="0 0 390 116"
          className="h-auto w-[290px] sm:w-[350px] md:w-[400px] drop-shadow-[0_4px_0_rgba(27,20,38,0.88)]"
          role="img"
          aria-label="Sakura Blade"
        >
          {/* Vermilion sun seal behind blade */}
          <circle cx="44" cy="52" r="30" fill="#c93b4b" stroke="#1b1426" strokeWidth="4" />
          <circle cx="44" cy="52" r="24" fill="none" stroke="#ffdfb8" strokeWidth="1.5" opacity="0.65" />
          {/* Stylised five-petal sakura emblem inside seal */}
          <g transform="translate(44 52)" fill="#ffe9ef">
            <ellipse cx="0" cy="-10" rx="4.5" ry="7" />
            <ellipse cx="9.5" cy="-3" rx="4.5" ry="7" transform="rotate(72 9.5 -3)" />
            <ellipse cx="5.8" cy="8.2" rx="4.5" ry="7" transform="rotate(144 5.8 8.2)" />
            <ellipse cx="-5.8" cy="8.2" rx="4.5" ry="7" transform="rotate(216 -5.8 8.2)" />
            <ellipse cx="-9.5" cy="-3" rx="4.5" ry="7" transform="rotate(288 -9.5 -3)" />
            <circle cx="0" cy="0" r="3.2" fill="#ffd177" />
          </g>

          {/* Horizontal katana blade underline cutting across crest */}
          <path
            d="M14 91 L336 89 L374 81 L338 95 L14 97 Z"
            fill="#f7efe4"
            stroke="#1b1426"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <rect x="14" y="89" width="44" height="9" rx="1.5" fill="#2c223f" stroke="#1b1426" strokeWidth="3" />
          <rect x="58" y="84" width="6" height="19" rx="1" fill="#ffd177" stroke="#1b1426" strokeWidth="2.5" />

          {/* Title wordmark */}
          <text
            x="92"
            y="48"
            fill="#fff8ee"
            stroke="#1b1426"
            strokeWidth="5"
            paintOrder="stroke fill"
            style={{
              fontFamily: '"DotGothic16", monospace',
              fontSize: '42px',
              letterSpacing: '0.09em',
            }}
          >
            SAKURA
          </text>
          <text
            x="95"
            y="79"
            fill="#ffd177"
            stroke="#1b1426"
            strokeWidth="3.5"
            paintOrder="stroke fill"
            style={{
              fontFamily: '"Silkscreen", monospace',
              fontSize: '21px',
              fontWeight: 700,
              letterSpacing: '0.28em',
            }}
          >
            BLADE
          </text>
        </svg>

        <div className="pointer-events-auto mt-6 flex items-center gap-6 pl-4 sm:pl-[92px]">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="shrine-btn-primary font-pixel-num cursor-pointer px-7 py-3.5 text-xs sm:text-sm font-bold tracking-[0.14em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffd177]"
          >
            Start Game
          </button>

          {bestScore > 0 && (
            <div className="flex flex-col">
              <span className="font-pixel-num text-[10px] tracking-[0.14em] text-[#e6cbb8] hud-text-shadow-sm uppercase">
                Best
              </span>
              <span className="font-pixel-num text-lg font-bold text-[#ffcf70] hud-text-shadow-sm">
                {Math.round(bestScore)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Single flat borderless bottom control hint line */}
      <div className="flex items-center justify-center pb-1">
        <p className="font-pixel-num text-center text-[10px] sm:text-[11px] tracking-[0.06em] text-[#f4e4d6] hud-text-shadow-sm">
          WASD Move <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> Space Jump{' '}
          <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> J / Click Slash{' '}
          <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> H Spin{' '}
          <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> Shift Dash{' '}
          <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> E Tempest{' '}
          <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> Esc Pause
        </p>
      </div>
    </div>
  );
}
