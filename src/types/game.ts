export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type WallMode = 'classic' | 'wrap';

export type SpeedPreset = 'chill' | 'arcade' | 'turbo';

export type ControlLayout = 'both' | 'swipe' | 'dpad';

export type PaletteId = 'dmg-lcd' | 'amber-crt' | 'emerald-crt' | 'pocket-ice';

export interface GridPoint {
  x: number;
  y: number;
}

export interface BonusFood {
  x: number;
  y: number;
  expiresAt: number;
  durationMs: number;
}

export interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface SwipePulse {
  x: number;
  y: number;
  direction: Direction;
  life: number;
  maxLife: number;
}

export interface ScoreEntry {
  id: string;
  score: number;
  length: number;
  wallMode: WallMode;
  speed: SpeedPreset;
  date: string;
}

export interface RetroPalette {
  id: PaletteId;
  name: string;
  isLcdLight: boolean;
  screenBg: string;
  gridDot: string;
  snakeHead: string;
  snakeBody: string;
  snakeBodyAlt: string;
  snakeBellyHighlight: string;
  snakeEye: string;
  tongue: string;
  foodPrimary: string;
  foodHighlight: string;
  foodLeaf: string;
  bonusPrimary: string;
  bonusSpark: string;
  overlayBg: string;
  overlayText: string;
  overlayMuted: string;
  accent: string;
  accentText: string;
}
