import type { HudSnapshot } from '../game3d/types3d';

interface HudOverlayProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchDir: (control: 'left' | 'right' | 'up' | 'down' | 'jump', pressed: boolean) => void;
  onTouchAction: (action: 'attack' | 'heavy' | 'dash' | 'tempest') => void;
}

function HeroPortrait() {
  return (
    <div
      className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden bg-[#2b1f3b] border border-[#f2d6a7]/80 shadow-[inset_0_0_0_1px_rgba(20,14,29,0.9)] sm:h-14 sm:w-14"
      aria-hidden="true"
    >
      {/* Crisp pixel-art samurai/shrine-blade bust portrait */}
      <svg viewBox="0 0 16 16" className="h-full w-full" style={{ imageRendering: 'pixelated' }}>
        <rect x="0" y="0" width="16" height="16" fill="#322346" />
        <rect x="2" y="1" width="12" height="10" fill="#4f355e" />
        <rect x="11" y="2" width="3" height="3" fill="#ff9bb4" opacity="0.65" />
        {/* Cloak & scarf */}
        <rect x="3" y="11" width="10" height="5" fill="#1e172c" />
        <rect x="4" y="11" width="8" height="2" fill="#c93b4b" />
        <rect x="10" y="12" width="4" height="2" fill="#da4858" />
        <rect x="6" y="13" width="4" height="3" fill="#f2dfc8" />
        {/* Head & face */}
        <rect x="5" y="5" width="6" height="6" fill="#f6d8bd" />
        {/* Eyes */}
        <rect x="6" y="7" width="1" height="2" fill="#1b1426" />
        <rect x="9" y="7" width="1" height="2" fill="#1b1426" />
        {/* Dark indigo hair & headband */}
        <rect x="4" y="3" width="8" height="3" fill="#1a162b" />
        <rect x="3" y="4" width="2" height="5" fill="#1a162b" />
        <rect x="11" y="4" width="2" height="5" fill="#1a162b" />
        <rect x="4" y="5" width="8" height="1" fill="#c93b4b" />
        <rect x="7" y="5" width="2" height="1" fill="#ffd177" />
        <rect x="5" y="2" width="6" height="1" fill="#2e2747" />
        <rect x="4" y="3" width="2" height="1" fill="#4a3f6b" />
      </svg>
    </div>
  );
}

function SpiritOrb({ fillRatio, id }: { fillRatio: number; id: number }) {
  const full = fillRatio >= 1;
  const clipId = `orb-clip-${id}`;
  return (
    <div className="relative flex h-5 w-5 items-center justify-center sm:h-6 sm:w-6">
      <svg viewBox="0 0 24 24" className="h-full w-full drop-shadow-[0_2px_0_rgba(18,12,28,0.95)]" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y={24 - 24 * fillRatio} width="24" height={24 * fillRatio} />
          </clipPath>
        </defs>
        <circle cx="12" cy="12" r="9.5" fill="#1b1426" stroke="#120c1c" strokeWidth="2.4" />
        <circle
          cx="12"
          cy="12"
          r="7.4"
          fill={full ? '#ff8fab' : '#c9688a'}
          clipPath={`url(#${clipId})`}
        />
        <circle
          cx="12"
          cy="12"
          r="7.4"
          fill="none"
          stroke={full ? '#ffe599' : '#6c586d'}
          strokeWidth={full ? '2' : '1.2'}
        />
        {full && <circle cx="9.2" cy="8.8" r="2.1" fill="#fff5f8" />}
      </svg>
    </div>
  );
}

export function HudOverlay({
  hud,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTouchDir,
  onTouchAction,
}: HudOverlayProps) {
  const spiritOrbsReady = Math.floor(hud.spirit / 100);
  const lowHp = hud.hp > 0 && hud.hp <= 2;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3.5 sm:p-5">
      {/* Subtle critical low-HP peripheral crimson vignette */}
      {lowHp && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 90px rgba(201, 45, 68, 0.46)',
          }}
        />
      )}

      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Cluster: JRPG Hero Status Panel */}
        <div className="jrpg-panel flex items-center gap-3 px-2.5 py-2 sm:px-3 sm:py-2.5">
          <HeroPortrait />

          <div className="flex min-w-[150px] flex-col gap-1.5 sm:min-w-[190px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-pixel-display text-sm font-bold tracking-[0.08em] text-[#fff6ea] sm:text-base leading-none">
                KAZE
              </span>
              <span
                className="font-pixel-num text-[11px] font-bold leading-none text-[#ffdfb8]"
                aria-label={`Health ${hud.hp} of ${hud.maxHp}`}
              >
                HP {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* Continuous JRPG HP bar with trailing ghost damage bar */}
            <div className="jrpg-bar-frame relative h-2.5 w-full overflow-hidden p-px sm:h-3">
              <div
                className="absolute inset-y-px left-px bg-[#f5c073] transition-[width] duration-75"
                style={{ width: `calc(${ghostPct}% - 2px)` }}
              />
              <div
                className="relative h-full transition-[width] duration-75"
                style={{
                  width: `${hpPct}%`,
                  background: lowHp ? '#e84354' : 'linear-gradient(90deg, #b8293d 0%, #e0485b 65%, #ff828e 100%)',
                }}
              />
            </div>

            {/* SP Sakura Orbs */}
            <div
              className="flex items-center gap-1"
              aria-label={`Tempest Spirit ${spiritOrbsReady} of 3 orbs ready`}
            >
              <span className="font-pixel-num mr-0.5 text-[10px] tracking-[0.1em] text-[#ffd4df]">
                SP
              </span>
              {[0, 1, 2].map((orbIdx) => {
                const ratio = Math.max(0, Math.min(1, (hud.spirit - orbIdx * 100) / 100));
                return <SpiritOrb key={orbIdx} id={orbIdx} fillRatio={ratio} />;
              })}
              {spiritOrbsReady > 0 && (
                <span className="font-pixel-num ml-1.5 text-[10px] font-bold tracking-[0.05em] text-[#ffcf70]">
                  [E] Tempest
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Cluster: Wave / Score / Best + Utility Buttons */}
        <div className="flex items-start gap-2.5 sm:gap-3.5">
          <div className="jrpg-panel flex items-baseline gap-4 px-3 py-2 sm:gap-5 sm:px-4">
            <div className="flex flex-col items-end">
              <span className="font-pixel-num text-[9px] tracking-[0.14em] text-[#dfc5b0] uppercase">
                Wave
              </span>
              <span className="font-pixel-num text-lg font-bold leading-none text-[#fff6ea] sm:text-xl">
                {hud.wave}/{hud.maxWaves}
              </span>
            </div>

            <div className="flex flex-col items-end">
              <span className="font-pixel-num text-[9px] tracking-[0.14em] text-[#dfc5b0] uppercase">
                Score
              </span>
              <span
                className="font-pixel-num text-lg font-bold leading-none text-[#ffcf70] sm:text-xl"
                data-testid="hud-score"
              >
                {Math.round(hud.score)}
              </span>
            </div>

            {hud.bestScore > 0 && (
              <div className="hidden flex-col items-end sm:flex">
                <span className="font-pixel-num text-[9px] tracking-[0.14em] text-[#cbb3a4] uppercase">
                  Best
                </span>
                <span className="font-pixel-num text-lg font-bold leading-none text-[#ffc2d1]">
                  {Math.round(hud.bestScore)}
                </span>
              </div>
            )}
          </div>

          {/* Square utility icon buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5 pt-0.5 sm:gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="shrine-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd177]"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" stroke="none" />
                  <path d="M16 9l5 6M21 9l-5 6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" stroke="none" />
                  <path d="M15.5 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" strokeLinecap="round" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="shrine-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd177]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5" />
                <path d="M4 4v4.5h4.5" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game (P or Escape)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="shrine-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd177]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <rect x="6" y="5" width="4.2" height="14" rx="1" />
                <rect x="13.8" y="5" width="4.2" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Wave Banner (brief center-upper announcement, never blocks combat) */}
      {hud.waveBannerText && (
        <div className="pointer-events-none fixed inset-x-0 top-20 flex justify-center sm:top-24">
          <div className="font-pixel-display text-2xl font-bold tracking-[0.14em] text-[#fff3de] hud-text-shadow sm:text-3xl">
            {hud.waveBannerText}
          </div>
        </div>
      )}

      {/* Dynamic Combo Counter (mid-right perimeter, shown only on active combo >= 2) */}
      {hud.combo >= 2 && (
        <div className="pointer-events-none fixed right-4 top-28 flex flex-col items-end sm:right-6">
          <div className="flex items-baseline gap-1.5">
            <span className="font-pixel-num text-3xl font-bold leading-none text-[#ffcf70] hud-text-shadow sm:text-4xl">
              {hud.combo}
            </span>
            <span className="font-pixel-num text-xs font-bold tracking-[0.1em] text-[#ff9bb4] hud-text-shadow-sm uppercase">
              Hit
            </span>
          </div>
          <div className="jrpg-bar-frame mt-1 h-1.5 w-24 p-px">
            <div
              className="h-full bg-[#ffcf70]"
              style={{ transform: `scaleX(${hud.comboRatio})`, transformOrigin: 'right' }}
            />
          </div>
        </div>
      )}

      {/* Bottom area: Boss Vitality Bar, Desktop Compact Action Hints, OR Touch Controls */}
      <div className="flex flex-col items-center gap-2.5 pb-1">
        {hud.boss && (
          <div className="jrpg-panel w-full max-w-xl px-3.5 py-2">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="font-pixel-display text-sm font-bold tracking-[0.06em] text-[#fff2e0] sm:text-base">
                {hud.boss.name}
              </span>
              <span className="font-pixel-num text-xs font-bold text-[#ffd177]">
                {Math.round(hud.boss.hp)} / {hud.boss.maxHp}
              </span>
            </div>
            <div className="jrpg-bar-frame relative h-3 w-full overflow-hidden p-px sm:h-3.5">
              <div
                className="absolute inset-y-px left-px bg-[#f5c073]"
                style={{ width: `calc(${Math.max(0, hud.boss.ghostHp / hud.boss.maxHp) * 100}% - 2px)` }}
              />
              <div
                className="relative h-full"
                style={{
                  width: `${Math.max(0, hud.boss.hp / hud.boss.maxHp) * 100}%`,
                  background: 'linear-gradient(90deg, #9d1e32 0%, #d93848 60%, #ff7f6e 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* Quiet single-line desktop combat legend */}
        <div className="hidden items-center justify-center md:flex">
          <p className="font-pixel-num text-[10px] tracking-[0.06em] text-[#f0dfd1]/90 hud-text-shadow-sm">
            J / Click Slash <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> H Spin{' '}
            <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> Shift Dash{' '}
            <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> Space Jump{' '}
            <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span> E Tempest
          </p>
        </div>

        {/* Touch controls shown strictly on narrow/mobile screens */}
        <div className="pointer-events-auto flex w-full items-end justify-between md:hidden">
          <div className="grid grid-cols-3 gap-1.5">
            <div />
            <button
              type="button"
              aria-label="Move up"
              onPointerDown={() => onTouchDir('up', true)}
              onPointerUp={() => onTouchDir('up', false)}
              onPointerCancel={() => onTouchDir('up', false)}
              onPointerLeave={() => onTouchDir('up', false)}
              className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-base"
            >
              ↑
            </button>
            <div />
            <button
              type="button"
              aria-label="Move left"
              onPointerDown={() => onTouchDir('left', true)}
              onPointerUp={() => onTouchDir('left', false)}
              onPointerCancel={() => onTouchDir('left', false)}
              onPointerLeave={() => onTouchDir('left', false)}
              className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-base"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Move down"
              onPointerDown={() => onTouchDir('down', true)}
              onPointerUp={() => onTouchDir('down', false)}
              onPointerCancel={() => onTouchDir('down', false)}
              onPointerLeave={() => onTouchDir('down', false)}
              className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-base"
            >
              ↓
            </button>
            <button
              type="button"
              aria-label="Move right"
              onPointerDown={() => onTouchDir('right', true)}
              onPointerUp={() => onTouchDir('right', false)}
              onPointerCancel={() => onTouchDir('right', false)}
              onPointerLeave={() => onTouchDir('right', false)}
              className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-base"
            >
              →
            </button>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                aria-label="Heavy spin"
                onPointerDown={() => onTouchAction('heavy')}
                className="shrine-icon-btn font-pixel-num flex h-11 w-12 items-center justify-center text-[10px] font-bold"
              >
                SPN
              </button>
              {spiritOrbsReady > 0 && (
                <button
                  type="button"
                  aria-label="Sakura Tempest"
                  onPointerDown={() => onTouchAction('tempest')}
                  className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-[10px] font-bold text-[#ffcf70]"
                >
                  SP
                </button>
              )}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={() => onTouchDir('jump', true)}
                onPointerUp={() => onTouchDir('jump', false)}
                onPointerCancel={() => onTouchDir('jump', false)}
                onPointerLeave={() => onTouchDir('jump', false)}
                className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-[10px] font-bold"
              >
                JMP
              </button>
              <button
                type="button"
                aria-label="Dash"
                onPointerDown={() => onTouchAction('dash')}
                className="shrine-icon-btn font-pixel-num flex h-11 w-11 items-center justify-center text-[10px] font-bold"
              >
                DSH
              </button>
              <button
                type="button"
                aria-label="Slash"
                onPointerDown={() => onTouchAction('attack')}
                className="shrine-btn-primary font-pixel-num flex h-11 w-14 items-center justify-center text-[10px] font-bold"
              >
                CUT
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
