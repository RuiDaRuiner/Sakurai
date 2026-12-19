import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { GameEngine3D } from './game3d/engine3d';
import { MAX_WAVES, type HudSnapshot } from './game3d/types3d';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  hp: 6,
  maxHp: 6,
  ghostHp: 6,
  spirit: 100,
  maxSpirit: 300,
  score: 0,
  bestScore: 0,
  wave: 1,
  maxWaves: MAX_WAVES,
  waveBannerText: '',
  combo: 0,
  maxCombo: 0,
  comboRatio: 0,
  kills: 0,
  parries: 0,
  damageTaken: 0,
  runTime: 0,
  muted: false,
  boss: null,
  enemiesAlive: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const floatLayerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine3D | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const engine = new GameEngine3D(mount, floatLayerRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1b162d]">
      {/* Isolated full-viewport Three.js WebGL mount */}
      <div
        ref={mountRef}
        data-testid="game-canvas"
        aria-label="Sakura Blade 3D game arena"
        className="absolute inset-0 h-full w-full outline-none"
      />

      {/* DOM-projected floating damage numbers managed directly by GameEngine3D */}
      <div
        ref={floatLayerRef}
        className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
        aria-hidden="true"
      />

      {hud.mode === 'title' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          onStart={() => engineRef.current?.startRun()}
        />
      )}

      {hud.mode === 'playing' && (
        <HudOverlay
          hud={hud}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startRun()}
          onTouchDir={(control, pressed) =>
            engineRef.current?.setTouchDir(control, pressed)
          }
          onTouchAction={(action) => engineRef.current?.triggerTouchAction(action)}
        />
      )}

      {(hud.mode === 'paused' || hud.mode === 'gameover' || hud.mode === 'victory') && (
        <StatusModal
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startRun()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
