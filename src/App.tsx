import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RetroDPad } from './components/RetroDPad';
import { GRID_SIZE, SnakeCanvas } from './components/SnakeCanvas';
import {
  BonusFood,
  ControlLayout,
  Direction,
  FloatingScore,
  GameState,
  GridPoint,
  PaletteId,
  PixelParticle,
  ScoreEntry,
  SpeedPreset,
  SwipePulse,
  WallMode,
} from './types/game';
import { PALETTE_LIST, RETRO_PALETTES } from './utils/palettes';
import { soundEngine } from './utils/sound';

const STORAGE_KEYS = {
  HIGH_SCORE: 'pocket_viper_best_v1',
  HISTORY: 'pocket_viper_history_v1',
  PALETTE: 'pocket_viper_palette_v1',
  SOUND: 'pocket_viper_sound_v1',
  SCANLINES: 'pocket_viper_scanlines_v1',
  CONTROLS: 'pocket_viper_controls_v1',
  WALL_MODE: 'pocket_viper_wall_v1',
  SPEED: 'pocket_viper_speed_v1',
};

const INITIAL_SNAKE: GridPoint[] = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
  { x: 7, y: 10 },
];

const INITIAL_DIRECTION: Direction = 'RIGHT';

const SPEED_CONFIG: Record<SpeedPreset, { baseMs: number; minMs: number; stepDrop: number; label: string }> = {
  chill: { baseMs: 145, minMs: 95, stepDrop: 1.5, label: 'Chill' },
  arcade: { baseMs: 110, minMs: 68, stepDrop: 1.8, label: 'Arcade' },
  turbo: { baseMs: 80, minMs: 50, stepDrop: 1.4, label: 'Turbo' },
};

const OPPOSITE_DIR: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

function spawnRandomCell(occupied: GridPoint[]): GridPoint {
  const occupiedSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const free: GridPoint[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupiedSet.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  // Preferences & persisted settings
  const [paletteId, setPaletteId] = useState<PaletteId>(() =>
    loadJSON<PaletteId>(STORAGE_KEYS.PALETTE, 'dmg-lcd')
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadJSON<boolean>(STORAGE_KEYS.SOUND, true)
  );
  const [scanlinesEnabled, setScanlinesEnabled] = useState<boolean>(() =>
    loadJSON<boolean>(STORAGE_KEYS.SCANLINES, true)
  );
  const [controlLayout, setControlLayout] = useState<ControlLayout>(() =>
    loadJSON<ControlLayout>(STORAGE_KEYS.CONTROLS, 'both')
  );
  const [wallMode, setWallMode] = useState<WallMode>(() =>
    loadJSON<WallMode>(STORAGE_KEYS.WALL_MODE, 'classic')
  );
  const [speedPreset, setSpeedPreset] = useState<SpeedPreset>(() =>
    loadJSON<SpeedPreset>(STORAGE_KEYS.SPEED, 'arcade')
  );
  const [bestScore, setBestScore] = useState<number>(() =>
    loadJSON<number>(STORAGE_KEYS.HIGH_SCORE, 0)
  );
  const [scoreHistory, setScoreHistory] = useState<ScoreEntry[]>(() =>
    loadJSON<ScoreEntry[]>(STORAGE_KEYS.HISTORY, [])
  );

  // Live reactive UI state
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [snake, setSnake] = useState<GridPoint[]>(INITIAL_SNAKE);
  const [direction, setDirection] = useState<Direction>(INITIAL_DIRECTION);
  const [food, setFood] = useState<GridPoint>({ x: 15, y: 10 });
  const [bonusFood, setBonusFood] = useState<BonusFood | null>(null);
  const [digestCells, setDigestCells] = useState<number[]>([]);
  const [score, setScore] = useState<number>(0);
  const [applesEaten, setApplesEaten] = useState<number>(0);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [shakeTrigger, setShakeTrigger] = useState<number>(0);

  // High-frequency refs for zero-lag game loop & input queue
  const gameStateRef = useRef<GameState>('TITLE_MENU');
  const snakeRef = useRef<GridPoint[]>(INITIAL_SNAKE);
  const directionRef = useRef<Direction>(INITIAL_DIRECTION);
  const turnQueueRef = useRef<Direction[]>([]);
  const foodRef = useRef<GridPoint>({ x: 15, y: 10 });
  const bonusFoodRef = useRef<BonusFood | null>(null);
  const digestRef = useRef<number[]>([]);
  const scoreRef = useRef<number>(0);
  const applesRef = useRef<number>(0);
  const lastStepTimeRef = useRef<number>(0);

  // Canvas FX refs
  const particlesRef = useRef<PixelParticle[]>([]);
  const floatingScoresRef = useRef<FloatingScore[]>([]);
  const swipePulsesRef = useRef<SwipePulse[]>([]);

  const palette = RETRO_PALETTES[paletteId] ?? RETRO_PALETTES['dmg-lcd'];

  // Sync audio & storage preferences
  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
    localStorage.setItem(STORAGE_KEYS.SOUND, JSON.stringify(soundEnabled));
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PALETTE, JSON.stringify(paletteId));
  }, [paletteId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SCANLINES, JSON.stringify(scanlinesEnabled));
  }, [scanlinesEnabled]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CONTROLS, JSON.stringify(controlLayout));
  }, [controlLayout]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WALL_MODE, JSON.stringify(wallMode));
  }, [wallMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SPEED, JSON.stringify(speedPreset));
  }, [speedPreset]);

  const spawnBurst = useCallback(
    (gridX: number, gridY: number, color: string, count: number) => {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;

      const cx = gridX * 16 + 8;
      const cy = gridY * 16 + 8;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 28 + Math.random() * 55;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() > 0.45 ? 2 : 3,
          color,
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55,
        });
      }
    },
    []
  );

  const spawnScorePopup = useCallback((gridX: number, gridY: number, text: string, color: string) => {
    floatingScoresRef.current.push({
      x: Math.min(296, Math.max(24, gridX * 16 + 8)),
      y: Math.max(18, gridY * 16),
      text,
      color,
      life: 0.7,
      maxLife: 0.7,
    });
  }, []);

  const triggerHaptic = useCallback((ms: number) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }, []);

  const startNewGame = useCallback(() => {
    const startSnake = [...INITIAL_SNAKE];
    const firstFood = spawnRandomCell(startSnake);

    snakeRef.current = startSnake;
    directionRef.current = INITIAL_DIRECTION;
    turnQueueRef.current = [];
    foodRef.current = firstFood;
    bonusFoodRef.current = null;
    digestRef.current = [];
    scoreRef.current = 0;
    applesRef.current = 0;
    particlesRef.current = [];
    floatingScoresRef.current = [];
    swipePulsesRef.current = [];
    lastStepTimeRef.current = performance.now();

    gameStateRef.current = 'PLAYING';
    setSnake(startSnake);
    setDirection(INITIAL_DIRECTION);
    setFood(firstFood);
    setBonusFood(null);
    setDigestCells([]);
    setScore(0);
    setApplesEaten(0);
    setIsNewRecord(false);
    setGameState('PLAYING');

    soundEngine.playStart();
    triggerHaptic(10);
  }, [triggerHaptic]);

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
      soundEngine.playPause();
    } else if (gameStateRef.current === 'PAUSED') {
      lastStepTimeRef.current = performance.now();
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      soundEngine.playStart();
    }
  }, []);

  const handleStartOrResume = useCallback(() => {
    if (gameStateRef.current === 'PAUSED') {
      togglePause();
    } else {
      startNewGame();
    }
  }, [startNewGame, togglePause]);

  const enqueueDirection = useCallback(
    (
      nextDir: Direction,
      source: 'swipe' | 'dpad' | 'key' = 'key',
      clientPos?: { x: number; y: number }
    ) => {
      if (gameStateRef.current !== 'PLAYING') return;

      const queue = turnQueueRef.current;
      const effectiveCurrent = queue.length > 0 ? queue[queue.length - 1] : directionRef.current;

      if (nextDir === effectiveCurrent || OPPOSITE_DIR[effectiveCurrent] === nextDir) {
        return;
      }

      if (queue.length < 2) {
        queue.push(nextDir);
        soundEngine.playTurn();
        if (source !== 'key') {
          triggerHaptic(6);
        }
        if (source === 'swipe' && clientPos) {
          swipePulsesRef.current.push({
            x: clientPos.x,
            y: clientPos.y,
            direction: nextDir,
            life: 0.24,
            maxLife: 0.24,
          });
        }
      }
    },
    [triggerHaptic]
  );

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
      }

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        enqueueDirection('UP', 'key');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        enqueueDirection('DOWN', 'key');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        enqueueDirection('LEFT', 'key');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        enqueueDirection('RIGHT', 'key');
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (gameStateRef.current === 'TITLE_MENU' || gameStateRef.current === 'GAME_OVER') {
          startNewGame();
        } else if (e.key === ' ') {
          togglePause();
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          togglePause();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        setSoundEnabled((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enqueueDirection, startNewGame, togglePause]);

  // Step interval calculation with gradual arcade acceleration
  const currentStepMs = useMemo(() => {
    const cfg = SPEED_CONFIG[speedPreset];
    return Math.max(cfg.minMs, Math.round(cfg.baseMs - applesEaten * cfg.stepDrop));
  }, [speedPreset, applesEaten]);

  // Core simulation loop
  useEffect(() => {
    let rafId = 0;

    const finalizeGameOver = (head: GridPoint) => {
      gameStateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
      setShakeTrigger((n) => n + 1);
      spawnBurst(head.x, head.y, palette.foodPrimary, 14);
      soundEngine.playGameOver();
      triggerHaptic(40);

      const finalScore = scoreRef.current;
      const finalLen = snakeRef.current.length;

      if (finalScore > 0) {
        setBestScore((prevBest) => {
          const nextBest = Math.max(prevBest, finalScore);
          if (finalScore > prevBest) {
            setIsNewRecord(true);
          }
          localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, JSON.stringify(nextBest));
          return nextBest;
        });

        const entry: ScoreEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          score: finalScore,
          length: finalLen,
          wallMode,
          speed: speedPreset,
          date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        };

        setScoreHistory((prev) => {
          const updated = [entry, ...prev]
            .sort((a, b) => b.score - a.score)
            .slice(0, 5);
          localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(updated));
          return updated;
        });
      }
    };

    const tickStep = (now: number) => {
      const cfg = SPEED_CONFIG[speedPreset];
      const stepInterval = Math.max(cfg.minMs, cfg.baseMs - applesRef.current * cfg.stepDrop);

      // Expire bonus food if timed out
      if (bonusFoodRef.current && Date.now() >= bonusFoodRef.current.expiresAt) {
        bonusFoodRef.current = null;
        setBonusFood(null);
      }

      if (now - lastStepTimeRef.current < stepInterval) {
        return;
      }
      lastStepTimeRef.current = now;

      // Consume next buffered turn
      let moveDir = directionRef.current;
      if (turnQueueRef.current.length > 0) {
        const queued = turnQueueRef.current.shift()!;
        if (OPPOSITE_DIR[moveDir] !== queued) {
          moveDir = queued;
        }
      }
      directionRef.current = moveDir;
      setDirection(moveDir);

      const curSnake = snakeRef.current;
      const head = curSnake[0];
      let nx = head.x + (moveDir === 'RIGHT' ? 1 : moveDir === 'LEFT' ? -1 : 0);
      let ny = head.y + (moveDir === 'DOWN' ? 1 : moveDir === 'UP' ? -1 : 0);

      // Wall check
      if (wallMode === 'classic') {
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
          finalizeGameOver(head);
          return;
        }
      } else {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      }

      const nextHead: GridPoint = { x: nx, y: ny };
      const ateRegular = nx === foodRef.current.x && ny === foodRef.current.y;
      const ateBonus =
        bonusFoodRef.current !== null &&
        nx === bonusFoodRef.current.x &&
        ny === bonusFoodRef.current.y;
      const grew = ateRegular || ateBonus;

      // Self collision check (ignore tail tip if not growing this tick)
      const bodyToCheck = grew ? curSnake : curSnake.slice(0, -1);
      if (bodyToCheck.some((seg) => seg.x === nx && seg.y === ny)) {
        finalizeGameOver(head);
        return;
      }

      const nextSnake = grew
        ? [nextHead, ...curSnake]
        : [nextHead, ...curSnake.slice(0, -1)];

      snakeRef.current = nextSnake;
      setSnake(nextSnake);

      // Advance digestion bulge down the body
      const nextDigest = digestRef.current
        .map((idx) => idx + 1)
        .filter((idx) => idx < nextSnake.length - 1);

      if (ateRegular) {
        const points = speedPreset === 'turbo' ? 15 : speedPreset === 'arcade' ? 10 : 10;
        scoreRef.current += points;
        applesRef.current += 1;
        setScore(scoreRef.current);
        setApplesEaten(applesRef.current);

        nextDigest.push(1);
        spawnBurst(nx, ny, palette.foodPrimary, 8);
        spawnScorePopup(nx, ny, `+${points}`, palette.snakeHead);
        soundEngine.playEat();
        triggerHaptic(12);

        const occupiedForFood = bonusFoodRef.current
          ? [...nextSnake, { x: bonusFoodRef.current.x, y: bonusFoodRef.current.y }]
          : nextSnake;
        const newFood = spawnRandomCell(occupiedForFood);
        foodRef.current = newFood;
        setFood(newFood);

        // Spawn golden bonus berry every 5 apples
        if (applesRef.current % 5 === 0 && !bonusFoodRef.current) {
          const bonusSpot = spawnRandomCell([...nextSnake, newFood]);
          const durationMs = 7000;
          const nextBonus: BonusFood = {
            x: bonusSpot.x,
            y: bonusSpot.y,
            expiresAt: Date.now() + durationMs,
            durationMs,
          };
          bonusFoodRef.current = nextBonus;
          setBonusFood(nextBonus);
        }
      }

      if (ateBonus && bonusFoodRef.current) {
        const bonusPts = 50;
        scoreRef.current += bonusPts;
        setScore(scoreRef.current);
        nextDigest.push(1);
        spawnBurst(nx, ny, palette.bonusPrimary, 12);
        spawnScorePopup(nx, ny, `+${bonusPts}`, palette.bonusPrimary);
        soundEngine.playBonus();
        triggerHaptic(18);
        bonusFoodRef.current = null;
        setBonusFood(null);
      }

      digestRef.current = nextDigest;
      setDigestCells(nextDigest);
    };

    const loop = (now: number) => {
      if (gameStateRef.current === 'PLAYING') {
        tickStep(now);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [palette, spawnBurst, spawnScorePopup, speedPreset, triggerHaptic, wallMode]);

  const speedMultiplier = (110 / currentStepMs).toFixed(1);
  const showDPad = controlLayout === 'both' || controlLayout === 'dpad';

  return (
    <div className="min-h-dvh bg-[#121417] text-[#F1F3F5] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-white/8 bg-[#16191D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#arena"
            className="font-pixel text-base sm:text-lg tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Pocket Viper
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a
              href="#arena"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Arena
            </a>
            <a
              href="#settings"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Settings
            </a>
            <a
              href="#scores"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Top Scores
            </a>
            <a
              href="#controls"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Controls
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-[#22262C] hover:bg-[#2B3038] border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" style={{ color: palette.accent }} />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
              <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left / Center Primary Focal Anchor: Retro Handheld Arcade Console */}
          <section
            id="arena"
            className="lg:col-span-7 flex flex-col items-center"
          >
            <div className="w-full max-w-[540px] rounded-2xl bg-[#1D2026] border border-white/10 shadow-[0_24px_48px_rgba(0,0,0,0.45)] p-3 sm:p-5">
              {/* Recessed Screen Bezel */}
              <div className="rounded-xl bg-[#0D0F12] border border-white/8 p-2.5 sm:p-3.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.8)]">
                {/* Unboxed LCD/CRT Readout Strip */}
                <div className="flex items-center justify-between gap-2 pb-2.5 px-1 text-xs sm:text-sm font-mono-tabular text-slate-300">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <span>
                      Score{' '}
                      <strong className="text-white font-bold">
                        {String(score).padStart(4, '0')}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>
                      Best{' '}
                      <strong style={{ color: palette.accent }} className="font-bold">
                        {String(Math.max(bestScore, score)).padStart(4, '0')}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Len {String(snake.length).padStart(2, '0')}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>{speedMultiplier}x</span>
                  </div>
                </div>

                {/* Pixel Screen + In-Screen Game State Overlays */}
                <div className="relative rounded-lg overflow-hidden border border-black/60">
                  <SnakeCanvas
                    snake={snake}
                    direction={direction}
                    food={food}
                    bonusFood={bonusFood}
                    digestCells={digestCells}
                    particlesRef={particlesRef}
                    floatingScoresRef={floatingScoresRef}
                    swipePulsesRef={swipePulsesRef}
                    palette={palette}
                    gameState={gameState}
                    wallMode={wallMode}
                    scanlinesEnabled={scanlinesEnabled}
                    shakeTrigger={shakeTrigger}
                    swipeEnabled={controlLayout !== 'dpad'}
                    onDirectionInput={enqueueDirection}
                    onStartOrResume={handleStartOrResume}
                  />

                  {/* Title Menu Overlay */}
                  {gameState === 'TITLE_MENU' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center"
                      style={{ backgroundColor: palette.overlayBg, color: palette.overlayText }}
                    >
                      <h1 className="font-pixel text-2xl sm:text-3xl tracking-tight mb-2 text-balance">
                        Pocket Viper
                      </h1>
                      <p
                        className="text-xs sm:text-sm max-w-xs mb-5 leading-relaxed"
                        style={{ color: palette.overlayMuted }}
                      >
                        Eat pixel berries to grow. Swipe anywhere on the screen without lifting
                        your thumb, use the D-pad, or press arrow keys.
                      </p>

                      <div className="flex items-center gap-3 text-xs font-mono-tabular mb-6 opacity-90">
                        <span>{wallMode === 'classic' ? 'Classic Walls' : 'Wrap Walls'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{SPEED_CONFIG[speedPreset].label} Speed</span>
                      </div>

                      <button
                        type="button"
                        onClick={startNewGame}
                        style={{
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                        }}
                        className="min-h-[44px] px-6 py-2.5 rounded-lg font-pixel text-sm font-bold tracking-wide hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      >
                        Start Game
                      </button>
                    </div>
                  )}

                  {/* Paused Overlay */}
                  {gameState === 'PAUSED' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center"
                      style={{ backgroundColor: palette.overlayBg, color: palette.overlayText }}
                    >
                      <h2 className="font-pixel text-2xl mb-2">Paused</h2>
                      <p className="text-xs mb-6" style={{ color: palette.overlayMuted }}>
                        Score {score} · Length {snake.length}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={togglePause}
                          style={{
                            backgroundColor: palette.accent,
                            color: palette.accentText,
                          }}
                          className="min-h-[44px] px-5 py-2.5 rounded-lg font-pixel text-xs sm:text-sm font-bold hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                        >
                          Resume
                        </button>
                        <button
                          type="button"
                          onClick={startNewGame}
                          className="min-h-[44px] px-4 py-2.5 rounded-lg border border-current/30 font-pixel text-xs hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                        >
                          Restart
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Game Over Overlay */}
                  {gameState === 'GAME_OVER' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center"
                      style={{ backgroundColor: palette.overlayBg, color: palette.overlayText }}
                    >
                      <h2 className="font-pixel text-2xl sm:text-3xl mb-1">Game Over</h2>
                      {isNewRecord ? (
                        <p
                          className="font-pixel text-xs mb-4"
                          style={{ color: palette.accent }}
                        >
                          New High Score!
                        </p>
                      ) : (
                        <p className="text-xs mb-4" style={{ color: palette.overlayMuted }}>
                          {wallMode === 'classic' ? 'Classic Walls' : 'Wrap Walls'} ·{' '}
                          {SPEED_CONFIG[speedPreset].label}
                        </p>
                      )}

                      <div className="flex items-center justify-center gap-6 mb-6 font-mono-tabular">
                        <div>
                          <div className="text-[11px] opacity-75">Final Score</div>
                          <div className="text-2xl font-bold">{score}</div>
                        </div>
                        <div className="h-8 w-px bg-current opacity-20" />
                        <div>
                          <div className="text-[11px] opacity-75">Length</div>
                          <div className="text-2xl font-bold">{snake.length}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={startNewGame}
                        style={{
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                        }}
                        className="min-h-[44px] px-6 py-2.5 rounded-lg font-pixel text-sm font-bold hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      >
                        Play Again
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Lower Handheld Deck: Tactile D-Pad + Action Buttons */}
              <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 px-1">
                {showDPad ? (
                  <div className="flex items-center justify-center w-full sm:w-auto">
                    <RetroDPad
                      onDirection={(dir) => enqueueDirection(dir, 'dpad')}
                      disabled={gameState !== 'PLAYING'}
                      accentColor={palette.accent}
                    />
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 text-center sm:text-left py-2">
                    Swipe directly on the screen to steer continuously.
                  </div>
                )}

                {/* Console Action Buttons (Pause/Play & Restart) */}
                <div className="flex sm:flex-col items-center sm:items-end justify-center gap-3 w-full sm:w-auto">
                  {gameState === 'PLAYING' || gameState === 'PAUSED' ? (
                    <button
                      type="button"
                      onClick={togglePause}
                      className="min-h-[46px] min-w-[120px] px-4 py-2.5 rounded-xl bg-[#272B33] hover:bg-[#313741] active:translate-y-[1px] border border-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                    >
                      {gameState === 'PAUSED' ? (
                        <>
                          <Play className="w-4 h-4" style={{ color: palette.accent }} />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-4 h-4" style={{ color: palette.accent }} />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startNewGame}
                      style={{
                        backgroundColor: palette.accent,
                        color: palette.accentText,
                      }}
                      className="min-h-[46px] min-w-[120px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:translate-y-[1px] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Game</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={startNewGame}
                    className="min-h-[46px] min-w-[120px] px-4 py-2.5 rounded-xl bg-[#22262D] hover:bg-[#2B3039] active:translate-y-[1px] border border-white/10 text-sm font-medium text-slate-300 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Settings, High Scores & Controls */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            {/* Settings Panel */}
            <section
              id="settings"
              className="rounded-2xl bg-[#1A1D22] border border-white/8 p-5 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-pixel text-base text-white">Game Settings</h2>
                <button
                  type="button"
                  onClick={() => setScanlinesEnabled((v) => !v)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    scanlinesEnabled
                      ? 'bg-white/10 border-white/20 text-white'
                      : 'bg-transparent border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span>{scanlinesEnabled ? 'Grid FX On' : 'Grid FX Off'}</span>
                </button>
              </div>

              {/* Speed Preset */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-400">Speed</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#121418] rounded-xl border border-white/5">
                  {(['chill', 'arcade', 'turbo'] as SpeedPreset[]).map((preset) => {
                    const active = speedPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSpeedPreset(preset)}
                        className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#2A2F38] text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {SPEED_CONFIG[preset].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wall Rules */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-400">Wall Mode</span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#121418] rounded-xl border border-white/5">
                  <button
                    type="button"
                    onClick={() => setWallMode('classic')}
                    className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      wallMode === 'classic'
                        ? 'bg-[#2A2F38] text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Classic Walls
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallMode('wrap')}
                    className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      wallMode === 'wrap'
                        ? 'bg-[#2A2F38] text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Wrap Around
                  </button>
                </div>
              </div>

              {/* Touch Layout */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-400">Touch Controls</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#121418] rounded-xl border border-white/5">
                  {(
                    [
                      { id: 'both', label: 'Swipe + Pad' },
                      { id: 'swipe', label: 'Swipe Only' },
                      { id: 'dpad', label: 'Pad Only' },
                    ] as { id: ControlLayout; label: string }[]
                  ).map((opt) => {
                    const active = controlLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setControlLayout(opt.id)}
                        className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#2A2F38] text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Retro Screen Palette */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-400">Screen Palette</span>
                <div className="grid grid-cols-2 gap-2">
                  {PALETTE_LIST.map((pal) => {
                    const active = pal.id === paletteId;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setPaletteId(pal.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#252A33] border-white/25 text-white'
                            : 'bg-[#14171C] border-white/8 text-slate-300 hover:border-white/15'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-5 h-5 rounded-md border border-white/20 shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: pal.screenBg }}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-xs"
                            style={{ backgroundColor: pal.snakeHead }}
                          />
                        </span>
                        <span className="text-xs font-medium truncate">{pal.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <PWAInstallButton
                accentColor={palette.accent}
                accentTextColor={palette.accentText}
              />
            </section>

            {/* High Scores Ledger */}
            <section
              id="scores"
              className="rounded-2xl bg-[#1A1D22] border border-white/8 p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4" style={{ color: palette.accent }} />
                  <h2 className="font-pixel text-base text-white">Top Scores</h2>
                </div>
                {scoreHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setScoreHistory([]);
                      setBestScore(0);
                      localStorage.removeItem(STORAGE_KEYS.HISTORY);
                      localStorage.removeItem(STORAGE_KEYS.HIGH_SCORE);
                    }}
                    className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {scoreHistory.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">
                  No completed runs yet. Finish a round to record your best score.
                </p>
              ) : (
                <div className="divide-y divide-white/8">
                  {scoreHistory.map((item, idx) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-tabular text-slate-500 w-4">
                          {idx + 1}.
                        </span>
                        <div className="truncate text-slate-300">
                          <span>{item.wallMode === 'classic' ? 'Classic' : 'Wrap'}</span>
                          <span aria-hidden="true" className="mx-1.5 text-slate-600">
                            ·
                          </span>
                          <span>{SPEED_CONFIG[item.speed].label}</span>
                          <span aria-hidden="true" className="mx-1.5 text-slate-600">
                            ·
                          </span>
                          <span className="text-slate-400">{item.date}</span>
                        </div>
                      </div>

                      <div className="font-mono-tabular text-right shrink-0">
                        <span className="font-bold text-white">{item.score}</span>
                        <span className="text-slate-500 ml-2">({item.length})</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Controls Reference */}
            <section
              id="controls"
              className="rounded-2xl bg-[#1A1D22] border border-white/8 p-5 space-y-2.5"
            >
              <h2 className="font-pixel text-base text-white">Controls</h2>
              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-white">Touch Swipe:</strong> Drag anywhere on the game
                  screen. Continuous turns register immediately without lifting your thumb.
                </p>
                <p>
                  <strong className="text-white">Tactile D-Pad:</strong> Tap any direction or slide
                  your thumb smoothly across the cross pad.
                </p>
                <p>
                  <strong className="text-white">Keyboard:</strong> Arrow keys or WASD to steer,
                  Space or P to pause, M to mute.
                </p>
              </div>
            </section>
          </aside>
        </div>
      </main>
      <OfflineIndicator />
    </div>
  );
}
