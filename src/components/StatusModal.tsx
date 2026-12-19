import type { HudSnapshot } from '../game3d/types3d';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StatusModal({ hud, onResume, onRestart, onTitle }: StatusModalProps) {
  const isPause = hud.mode === 'paused';
  const isVictory = hud.mode === 'victory';

  const heading = isPause ? 'Paused' : isVictory ? 'Shrine Cleared' : 'Fallen in Battle';
  const accentColor = isPause ? 'text-[#ffcf70]' : isVictory ? 'text-[#ffd98a]' : 'text-[#ff7a88]';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#120c1c]/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="shrine-frame flex w-full max-w-sm flex-col items-center p-6 sm:p-8 text-center">
        <h2
          id="modal-title"
          className={`font-pixel-display text-3xl font-bold tracking-[0.06em] ${accentColor}`}
        >
          {heading}
        </h2>

        <div className="mt-6 grid w-full grid-cols-3 gap-3 border-y border-[#f2dfc8]/20 py-4">
          {isVictory ? (
            <>
              <div className="flex flex-col items-center">
                <span className="font-pixel-num text-[9px] tracking-[0.12em] text-[#cbb6a8] uppercase">
                  Time
                </span>
                <span className="font-pixel-num mt-1 text-lg font-bold text-[#fff6ea]">
                  {formatTime(hud.runTime)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-pixel-num text-[9px] tracking-[0.12em] text-[#cbb6a8] uppercase">
                  Score
                </span>
                <span className="font-pixel-num mt-1 text-lg font-bold text-[#ffcf70]">
                  {Math.round(hud.score)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-pixel-num text-[9px] tracking-[0.12em] text-[#cbb6a8] uppercase">
                  Hits Taken
                </span>
                <span className="font-pixel-num mt-1 text-lg font-bold text-[#fff6ea]">
                  {hud.damageTaken}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center">
                <span className="font-pixel-num text-[9px] tracking-[0.12em] text-[#cbb6a8] uppercase">
                  Wave
                </span>
                <span className="font-pixel-num mt-1 text-lg font-bold text-[#fff6ea]">
                  {hud.wave}/{hud.maxWaves}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-pixel-num text-[9px] tracking-[0.12em] text-[#cbb6a8] uppercase">
                  Score
                </span>
                <span className="font-pixel-num mt-1 text-lg font-bold text-[#ffcf70]">
                  {Math.round(hud.score)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-pixel-num text-[9px] tracking-[0.12em] text-[#cbb6a8] uppercase">
                  Best
                </span>
                <span className="font-pixel-num mt-1 text-lg font-bold text-[#ffc2d1]">
                  {Math.round(hud.bestScore)}
                </span>
              </div>
            </>
          )}
        </div>

        {!isPause && (
          <p className="mt-3 text-xs text-[#dfd0c3] font-pixel-num">
            {hud.kills} Defeated <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span>{' '}
            {hud.maxCombo} Max Combo <span aria-hidden="true" className="mx-1.5 text-[#ffcf70]">·</span>{' '}
            {hud.parries} Parries
          </p>
        )}

        <div className="mt-6 flex w-full flex-col gap-3">
          {isPause ? (
            <>
              <button
                type="button"
                onClick={onResume}
                className="shrine-btn-primary font-pixel-num w-full cursor-pointer py-3 text-xs font-bold tracking-[0.14em] uppercase"
              >
                Resume
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onRestart}
                  className="shrine-btn-secondary font-pixel-num cursor-pointer py-2.5 text-xs font-bold tracking-[0.1em] uppercase"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={onTitle}
                  className="shrine-btn-secondary font-pixel-num cursor-pointer py-2.5 text-xs font-bold tracking-[0.1em] uppercase"
                >
                  Title
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="shrine-btn-primary font-pixel-num w-full cursor-pointer py-3 text-xs font-bold tracking-[0.14em] uppercase"
              >
                {isVictory ? 'Play Again' : 'Try Again'}
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="shrine-btn-secondary font-pixel-num w-full cursor-pointer py-2.5 text-xs font-bold tracking-[0.1em] uppercase"
              >
                Title Screen
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
