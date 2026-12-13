import React, { useEffect, useRef } from 'react';
import {
  BonusFood,
  Direction,
  FloatingScore,
  GameState,
  GridPoint,
  PixelParticle,
  RetroPalette,
  SwipePulse,
  WallMode,
} from '../types/game';

export const GRID_SIZE = 20;
const CELL_PX = 16; // 16x16 virtual pixels per tile -> 320x320 crisp canvas
const CANVAS_PX = GRID_SIZE * CELL_PX;
const SWIPE_THRESHOLD_PX = 18;

interface SnakeCanvasProps {
  snake: GridPoint[];
  direction: Direction;
  food: GridPoint;
  bonusFood: BonusFood | null;
  digestCells: number[]; // indices of segments currently digesting food
  particlesRef: React.MutableRefObject<PixelParticle[]>;
  floatingScoresRef: React.MutableRefObject<FloatingScore[]>;
  swipePulsesRef: React.MutableRefObject<SwipePulse[]>;
  palette: RetroPalette;
  gameState: GameState;
  wallMode: WallMode;
  scanlinesEnabled: boolean;
  shakeTrigger: number;
  swipeEnabled?: boolean;
  onDirectionInput: (dir: Direction, source?: 'swipe' | 'dpad' | 'key', clientPos?: { x: number; y: number }) => void;
  onStartOrResume: () => void;
}

export const SnakeCanvas: React.FC<SnakeCanvasProps> = ({
  snake,
  direction,
  food,
  bonusFood,
  digestCells,
  particlesRef,
  floatingScoresRef,
  swipePulsesRef,
  palette,
  gameState,
  wallMode,
  scanlinesEnabled,
  shakeTrigger,
  swipeEnabled = true,
  onDirectionInput,
  onStartOrResume,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swipeAnchorRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const shakeOffsetRef = useRef<{ x: number; y: number; frames: number }>({ x: 0, y: 0, frames: 0 });

  // Latest props ref for smooth 60fps requestAnimationFrame rendering of particles/FX
  const renderStateRef = useRef({
    snake,
    direction,
    food,
    bonusFood,
    digestCells,
    palette,
    gameState,
    wallMode,
  });

  useEffect(() => {
    renderStateRef.current = {
      snake,
      direction,
      food,
      bonusFood,
      digestCells,
      palette,
      gameState,
      wallMode,
    };
  }, [snake, direction, food, bonusFood, digestCells, palette, gameState, wallMode]);

  useEffect(() => {
    if (shakeTrigger > 0) {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReducedMotion) {
        shakeOffsetRef.current = { x: 0, y: 0, frames: 12 };
      }
    }
  }, [shakeTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawPixelRect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const {
        snake: curSnake,
        direction: curDir,
        food: curFood,
        bonusFood: curBonus,
        digestCells: curDigest,
        palette: pal,
        gameState: state,
        wallMode: wMode,
      } = renderStateRef.current;

      ctx.imageSmoothingEnabled = false;

      // Update screen shake
      let sx = 0;
      let sy = 0;
      if (shakeOffsetRef.current.frames > 0) {
        const mag = Math.ceil(shakeOffsetRef.current.frames / 3);
        sx = (Math.random() > 0.5 ? 1 : -1) * mag;
        sy = (Math.random() > 0.5 ? 1 : -1) * mag;
        shakeOffsetRef.current.frames -= 1;
      }

      // 1. Clear Screen
      ctx.fillStyle = pal.screenBg;
      ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

      ctx.save();
      ctx.translate(sx, sy);

      // 2. Retro Grid Dots
      ctx.fillStyle = pal.gridDot;
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        for (let gy = 0; gy < GRID_SIZE; gy++) {
          ctx.fillRect(gx * CELL_PX + 7, gy * CELL_PX + 7, 2, 2);
        }
      }

      // 3. Wall Mode Perimeter Cues
      if (wMode === 'classic') {
        ctx.fillStyle = pal.gridDot;
        ctx.fillRect(0, 0, CANVAS_PX, 2);
        ctx.fillRect(0, CANVAS_PX - 2, CANVAS_PX, 2);
        ctx.fillRect(0, 0, 2, CANVAS_PX);
        ctx.fillRect(CANVAS_PX - 2, 0, 2, CANVAS_PX);
      } else {
        // Wrap portals: subtle dashed corners
        ctx.fillStyle = pal.gridDot;
        for (let i = 0; i < CANVAS_PX; i += 16) {
          ctx.fillRect(i + 4, 0, 8, 1);
          ctx.fillRect(i + 4, CANVAS_PX - 1, 8, 1);
          ctx.fillRect(0, i + 4, 1, 8);
          ctx.fillRect(CANVAS_PX - 1, i + 4, 1, 8);
        }
      }

      // 4. Regular Pixel Apple Food
      const bobOffset = state === 'PLAYING' && Math.floor(now / 360) % 2 === 1 ? -1 : 0;
      const fx = curFood.x * CELL_PX;
      const fy = curFood.y * CELL_PX + bobOffset;

      // Stem & Leaf
      drawPixelRect(fx + 7, fy + 1, 2, 3, pal.foodLeaf);
      drawPixelRect(fx + 9, fy + 2, 3, 2, pal.foodLeaf);
      // Apple Body (pixel-notched silhouette)
      drawPixelRect(fx + 4, fy + 4, 8, 10, pal.foodPrimary);
      drawPixelRect(fx + 2, fy + 6, 12, 6, pal.foodPrimary);
      drawPixelRect(fx + 3, fy + 5, 10, 8, pal.foodPrimary);
      // Specular highlight glint
      drawPixelRect(fx + 4, fy + 6, 2, 2, pal.foodHighlight);
      drawPixelRect(fx + 4, fy + 8, 1, 2, pal.foodHighlight);

      // 5. Bonus Fruit (Golden Berry / Star)
      if (curBonus) {
        const bx = curBonus.x * CELL_PX;
        const by = curBonus.y * CELL_PX;
        const pulse = Math.floor(now / 150) % 2 === 0;

        // Shimmering sparkles
        if (pulse) {
          drawPixelRect(bx + 1, by + 1, 2, 2, pal.bonusSpark);
          drawPixelRect(bx + 13, by + 13, 2, 2, pal.bonusSpark);
        } else {
          drawPixelRect(bx + 13, by + 1, 2, 2, pal.bonusSpark);
          drawPixelRect(bx + 1, by + 13, 2, 2, pal.bonusSpark);
        }

        // Diamond pixel fruit
        drawPixelRect(bx + 6, by + 2, 4, 12, pal.bonusPrimary);
        drawPixelRect(bx + 2, by + 6, 12, 4, pal.bonusPrimary);
        drawPixelRect(bx + 4, by + 4, 8, 8, pal.bonusPrimary);
        drawPixelRect(bx + 5, by + 5, 2, 2, pal.bonusSpark);

        // Countdown bar above bonus fruit (or below if on top row)
        const remaining = Math.max(0, curBonus.expiresAt - Date.now());
        const ratio = Math.min(1, remaining / curBonus.durationMs);
        const barY = by >= 4 ? by - 3 : by + 16;
        drawPixelRect(bx + 2, barY, 12, 2, pal.gridDot);
        drawPixelRect(bx + 2, barY, Math.ceil(12 * ratio), 2, pal.bonusPrimary);
      }

      // 6. Articulated Pixel Snake (draw tail to head)
      const digestSet = new Set(curDigest);

      for (let i = curSnake.length - 1; i >= 0; i--) {
        const seg = curSnake[i];
        const sxPx = seg.x * CELL_PX;
        const syPx = seg.y * CELL_PX;
        const isHead = i === 0;
        const isTail = i === curSnake.length - 1;
        const isDigesting = digestSet.has(i);

        if (isHead) {
          // Head silhouette (14x14 centered)
          drawPixelRect(sxPx + 1, syPx + 1, 14, 14, pal.snakeHead);
          // Notched corners for rounded pixel feel
          drawPixelRect(sxPx + 1, syPx + 1, 2, 2, pal.screenBg);
          drawPixelRect(sxPx + 13, syPx + 1, 2, 2, pal.screenBg);
          drawPixelRect(sxPx + 1, syPx + 13, 2, 2, pal.screenBg);
          drawPixelRect(sxPx + 13, syPx + 13, 2, 2, pal.screenBg);
          // Re-fill inner 12x12 to keep corners clean
          drawPixelRect(sxPx + 2, syPx + 2, 12, 12, pal.snakeHead);

          // Connect neck to segment 1 if adjacent (not wrapped)
          if (curSnake.length > 1) {
            const next = curSnake[1];
            const dx = next.x - seg.x;
            const dy = next.y - seg.y;
            if (Math.abs(dx) + Math.abs(dy) === 1) {
              if (dx === 1) drawPixelRect(sxPx + 13, syPx + 3, 3, 10, pal.snakeHead);
              if (dx === -1) drawPixelRect(sxPx, syPx + 3, 3, 10, pal.snakeHead);
              if (dy === 1) drawPixelRect(sxPx + 3, syPx + 13, 10, 3, pal.snakeHead);
              if (dy === -1) drawPixelRect(sxPx + 3, syPx, 10, 3, pal.snakeHead);
            }
          }

          // Directional Eyes
          const isDead = state === 'GAME_OVER';
          const blink = state === 'PLAYING' && Math.floor(now / 2600) % 12 === 0 && (now % 2600) < 120;

          const drawEye = (ex: number, ey: number) => {
            if (isDead) {
              // Pixel X eye
              drawPixelRect(ex, ey, 1, 1, pal.snakeEye);
              drawPixelRect(ex + 2, ey, 1, 1, pal.snakeEye);
              drawPixelRect(ex + 1, ey + 1, 1, 1, pal.snakeEye);
              drawPixelRect(ex, ey + 2, 1, 1, pal.snakeEye);
              drawPixelRect(ex + 2, ey + 2, 1, 1, pal.snakeEye);
            } else if (blink) {
              drawPixelRect(ex, ey + 1, 3, 1, pal.snakeEye);
            } else {
              drawPixelRect(ex, ey, 3, 3, pal.snakeEye);
            }
          };

          if (curDir === 'RIGHT') {
            drawEye(sxPx + 9, syPx + 3);
            drawEye(sxPx + 9, syPx + 10);
          } else if (curDir === 'LEFT') {
            drawEye(sxPx + 4, syPx + 3);
            drawEye(sxPx + 4, syPx + 10);
          } else if (curDir === 'UP') {
            drawEye(sxPx + 3, syPx + 4);
            drawEye(sxPx + 10, syPx + 4);
          } else {
            drawEye(sxPx + 3, syPx + 9);
            drawEye(sxPx + 10, syPx + 9);
          }

          // Animated forked pixel tongue
          const distToFood = Math.abs(curFood.x - seg.x) + Math.abs(curFood.y - seg.y);
          const tongueFlick =
            state === 'PLAYING' &&
            (distToFood <= 4 ? Math.floor(now / 180) % 2 === 0 : Math.floor(now / 1600) % 4 === 0 && (now % 1600) < 260);

          if (tongueFlick) {
            if (curDir === 'RIGHT') {
              drawPixelRect(sxPx + 15, syPx + 7, 3, 2, pal.tongue);
              drawPixelRect(sxPx + 18, syPx + 6, 1, 1, pal.tongue);
              drawPixelRect(sxPx + 18, syPx + 9, 1, 1, pal.tongue);
            } else if (curDir === 'LEFT') {
              drawPixelRect(sxPx - 2, syPx + 7, 3, 2, pal.tongue);
              drawPixelRect(sxPx - 3, syPx + 6, 1, 1, pal.tongue);
              drawPixelRect(sxPx - 3, syPx + 9, 1, 1, pal.tongue);
            } else if (curDir === 'UP') {
              drawPixelRect(sxPx + 7, syPx - 2, 2, 3, pal.tongue);
              drawPixelRect(sxPx + 6, syPx - 3, 1, 1, pal.tongue);
              drawPixelRect(sxPx + 9, syPx - 3, 1, 1, pal.tongue);
            } else {
              drawPixelRect(sxPx + 7, syPx + 15, 2, 3, pal.tongue);
              drawPixelRect(sxPx + 6, syPx + 18, 1, 1, pal.tongue);
              drawPixelRect(sxPx + 9, syPx + 18, 1, 1, pal.tongue);
            }
          }
        } else if (isTail && curSnake.length > 1) {
          const prev = curSnake[i - 1];
          const dx = prev.x - seg.x;
          const dy = prev.y - seg.y;
          const tailColor = i % 2 === 0 ? pal.snakeBody : pal.snakeBodyAlt;

          if (Math.abs(dx) + Math.abs(dy) === 1) {
            if (dx === 1) {
              drawPixelRect(sxPx + 6, syPx + 4, 10, 8, tailColor);
              drawPixelRect(sxPx + 3, syPx + 6, 4, 4, tailColor);
            } else if (dx === -1) {
              drawPixelRect(sxPx, syPx + 4, 10, 8, tailColor);
              drawPixelRect(sxPx + 9, syPx + 6, 4, 4, tailColor);
            } else if (dy === 1) {
              drawPixelRect(sxPx + 4, syPx + 6, 8, 10, tailColor);
              drawPixelRect(sxPx + 6, syPx + 3, 4, 4, tailColor);
            } else {
              drawPixelRect(sxPx + 4, syPx, 8, 10, tailColor);
              drawPixelRect(sxPx + 6, syPx + 9, 4, 4, tailColor);
            }
          } else {
            drawPixelRect(sxPx + 4, syPx + 4, 8, 8, tailColor);
          }
        } else {
          // Body segment
          const bodyColor = i % 2 === 0 ? pal.snakeBody : pal.snakeBodyAlt;
          const pad = isDigesting ? 1 : 2;
          const size = CELL_PX - pad * 2;
          drawPixelRect(sxPx + pad, syPx + pad, size, size, bodyColor);

          // Bridge gaps to previous & next adjacent segments
          const prev = curSnake[i - 1];
          const next = curSnake[i + 1];
          const neighbors = [prev, next].filter(Boolean);
          for (const nb of neighbors) {
            const dx = nb.x - seg.x;
            const dy = nb.y - seg.y;
            if (Math.abs(dx) + Math.abs(dy) === 1) {
              if (dx === 1) drawPixelRect(sxPx + 12, syPx + 2, 4, 12, bodyColor);
              if (dx === -1) drawPixelRect(sxPx, syPx + 2, 4, 12, bodyColor);
              if (dy === 1) drawPixelRect(sxPx + 2, syPx + 12, 12, 4, bodyColor);
              if (dy === -1) drawPixelRect(sxPx + 2, syPx, 12, 4, bodyColor);
            }
          }

          // Retro pixel scale mark
          if (i % 2 === 0 || isDigesting) {
            drawPixelRect(sxPx + 6, syPx + 6, 4, 4, pal.snakeBellyHighlight);
          }
        }
      }

      // 7. Update & Render Pixel Particles
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        ctx.globalAlpha = Math.max(0.2, p.life / p.maxLife);
        drawPixelRect(p.x, p.y, p.size, p.size, p.color);
      }
      ctx.globalAlpha = 1;

      // 8. Update & Render Floating Score Popups
      const floats = floatingScoresRef.current;
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i];
        f.life -= dt;
        if (f.life <= 0) {
          floats.splice(i, 1);
          continue;
        }
        f.y -= 18 * dt;
        ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
        ctx.fillStyle = f.color;
        ctx.font = 'bold 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
      }
      ctx.globalAlpha = 1;

      // 9. Update & Render Smooth Swipe Visual Feedback Chevrons
      const pulses = swipePulsesRef.current;
      for (let i = pulses.length - 1; i >= 0; i--) {
        const sp = pulses[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          pulses.splice(i, 1);
          continue;
        }
        const alpha = (sp.life / sp.maxLife) * 0.55;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pal.snakeHead;
        const cx = sp.x;
        const cy = sp.y;
        // Crisp 5-pixel chevron arrow
        if (sp.direction === 'UP') {
          drawPixelRect(cx - 1, cy - 6, 2, 2, pal.snakeHead);
          drawPixelRect(cx - 3, cy - 4, 2, 2, pal.snakeHead);
          drawPixelRect(cx + 1, cy - 4, 2, 2, pal.snakeHead);
        } else if (sp.direction === 'DOWN') {
          drawPixelRect(cx - 1, cy + 4, 2, 2, pal.snakeHead);
          drawPixelRect(cx - 3, cy + 2, 2, 2, pal.snakeHead);
          drawPixelRect(cx + 1, cy + 2, 2, 2, pal.snakeHead);
        } else if (sp.direction === 'LEFT') {
          drawPixelRect(cx - 6, cy - 1, 2, 2, pal.snakeHead);
          drawPixelRect(cx - 4, cy - 3, 2, 2, pal.snakeHead);
          drawPixelRect(cx - 4, cy + 1, 2, 2, pal.snakeHead);
        } else {
          drawPixelRect(cx + 4, cy - 1, 2, 2, pal.snakeHead);
          drawPixelRect(cx + 2, cy - 3, 2, 2, pal.snakeHead);
          drawPixelRect(cx + 2, cy + 1, 2, 2, pal.snakeHead);
        }
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [particlesRef, floatingScoresRef, swipePulsesRef]);

  // Zero-lift continuous swipe tracking via Pointer Events
  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: CANVAS_PX / 2, y: CANVAS_PX / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_PX,
      y: ((clientY - rect.top) / rect.height) * CANVAS_PX,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Allow overlays to handle clicks when not playing
    if (!swipeEnabled || gameState !== 'PLAYING') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeAnchorRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!swipeEnabled || gameState !== 'PLAYING') return;
    const anchor = swipeAnchorRef.current;
    if (!anchor || anchor.pointerId !== e.pointerId) return;

    const dx = e.clientX - anchor.x;
    const dy = e.clientY - anchor.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) >= SWIPE_THRESHOLD_PX) {
      let dir: Direction;
      if (absX > absY) {
        dir = dx > 0 ? 'RIGHT' : 'LEFT';
      } else {
        dir = dy > 0 ? 'DOWN' : 'UP';
      }

      const canvasPos = toCanvasCoords(e.clientX, e.clientY);
      onDirectionInput(dir, 'swipe', canvasPos);

      // Reset anchor immediately so user can chain L-turns & U-turns without lifting finger!
      swipeAnchorRef.current = {
        x: e.clientX,
        y: e.clientY,
        pointerId: e.pointerId,
      };
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (swipeAnchorRef.current?.pointerId === e.pointerId) {
      swipeAnchorRef.current = null;
    }
  };

  return (
    <div
      className="relative w-full aspect-square overflow-hidden rounded-lg select-none"
      style={{
        backgroundColor: palette.screenBg,
        touchAction: swipeEnabled ? 'none' : 'manipulation',
      }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_PX}
        height={CANVAS_PX}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onDoubleClick={() => {
          if (gameState !== 'PLAYING') onStartOrResume();
        }}
        className="w-full h-full block pixelated cursor-crosshair"
        style={{ touchAction: swipeEnabled ? 'none' : 'manipulation' }}
        aria-label="Snake game board"
      />

      {scanlinesEnabled && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            palette.isLcdLight ? 'lcd-grid-overlay opacity-55' : 'scanlines-overlay opacity-75'
          }`}
        />
      )}
    </div>
  );
};
