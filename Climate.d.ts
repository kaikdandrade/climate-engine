export type ClimateName =
  | "daily"
  | "sunny"
  | "rain"
  | "storm"
  | "snow"
  | "autumn"
  | "petals"
  | "sandstorm"
  | "blizzard"
  | "ashfall"
  | "aurora"
  | "meteors"
  | "bubbles";

export type CanonicalClimateName = Exclude<ClimateName, "daily">;

export type WindDirection =
  | "right"
  | "left"
  | "diagonal_right"
  | "diagonal_left"
  | "swirl";

export type WindMode = "none" | "own" | "optional" | "required";

export interface WindRule {
  mode: WindMode;
  min?: number;
}

export interface ClimateDefaults {
  intensity: number;
  windPower: number;
  windDirection: WindDirection;
}

export type TimeOfDayMode = "auto" | "day" | "night";
export type TimeOfDay = "day" | "night";
export type FpsPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export interface FlashEvent {
  color: string;
  opacity: number;
  duration: number;
}

export interface ClimateOptions {
  canvas: HTMLCanvasElement;
  onFlash?: ((event: FlashEvent) => void) | null;
  showFps?: boolean;
  fpsPosition?: FpsPosition;
  transitionDuration?: number;
}

export interface WindVector {
  x: number;
  y: number;
  swirl: boolean;
}

export interface ClimateState {
  climate: CanonicalClimateName;
  intensity: number;
  windPower: number;
  windDirection: WindDirection;
  paused: boolean;
  particles: Record<string, unknown>[];
  splashes: Record<string, unknown>[];
  bolts: Record<string, unknown>[];
  snowColumns: { h: number; meltDelay: number; sparkleSeed: number }[];
  lastTime: number | null;
  lightningCooldown: number;
  nextTumbleweed: number;
  timeMode: TimeOfDayMode;
  stars: Record<string, unknown>[];
  shootingStars: Record<string, unknown>[];
  pops: Record<string, unknown>[];
  tornado: Record<string, unknown> | null;
  nextTornado: number;
  bubbleInteraction: boolean;
}

export class Climate {
  static WIND_RULES: Record<CanonicalClimateName, WindRule>;
  static DEFAULTS: Record<CanonicalClimateName, ClimateDefaults>;

  static rand(min: number, max: number): number;
  static randInt(min: number, max: number): number;
  static chance(probability: number): boolean;
  static pick<T>(items: readonly T[]): T;
  static clamp(value: number, min: number, max: number): number;
  static lerp(a: number, b: number, t: number): number;
  static mapRange(
    value: number,
    inMin: number,
    inMax: number,
    outMin: number,
    outMax: number,
  ): number;
  static formatLabel(value: string): string;
  static getWindVector(
    windDirection: WindDirection | string,
    windPower: number,
  ): WindVector;
  static wrap(value: number, min: number, max: number): number;

  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  onFlash: ((event: FlashEvent) => void) | null;
  quality: number;
  fps: number;
  showFps: boolean;
  fpsPosition: FpsPosition;
  transitionDuration: number;
  width: number;
  height: number;
  dpr: number;
  elapsed: number;
  destroyed: boolean;
  isRunning: boolean;
  state: ClimateState;

  constructor(options: ClimateOptions);

  setClimate(climate: ClimateName): void;
  setTransitionDuration(ms: number): void;
  setIntensity(value: number): void;
  setWindPower(value: number): void;
  getWindRule(climate?: ClimateName): WindRule;
  getDefaults(climate?: ClimateName): ClimateDefaults;
  applyDefaults(): ClimateDefaults;
  setBubbleInteraction(enabled: boolean): void;
  setWindDirection(value: WindDirection): void;
  setPaused(paused: boolean): void;
  togglePaused(): boolean;
  setTimeOfDay(mode: TimeOfDayMode): void;
  isNight(): boolean;
  getTimeOfDay(): TimeOfDay;
  setQuality(value: number): void;
  setShowFps(show: boolean, position?: FpsPosition): void;
  getFps(): number;
  getBubbleAt(x: number, y: number): Record<string, unknown> | null;
  popBubbleAt(x: number, y: number): boolean;
  resize(width: number, height: number, dpr?: number): void;
  tick(timestamp: number): void;
  start(): this;
  stop(): this;
  destroy(): void;
  dispose(): void;
}

export default Climate;
