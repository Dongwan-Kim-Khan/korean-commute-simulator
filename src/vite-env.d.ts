/// <reference types="vite/client" />

interface ThreeGameDiagnostics {
  frame: number;
  elapsed: number;
  score: number;
  targetScore: number;
  complete: boolean;
  phase?: string;
  fps?: number;
  perf?: { frames: number; avgFps: number; long: number; worst5: number; scale: number; quality?: { scale: number; lite: boolean; locked: boolean; changes: number }; prewarm?: string; ready?: boolean; marks?: Record<string, number>; longFrames: { at: number; ms: number; update: number; render: number; room: string; phase: string }[] };
  rage?: number;
  sleepy?: number;
  forceCount?: number;
  npcs?: number;
  busSpeed?: number;
  player: {
    position: { x: number; y: number; z: number };
    speed: number;
  };
  renderer: {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
    programs?: number;
  };
  canvas: {
    clientWidth: number;
    clientHeight: number;
    width: number;
    height: number;
    /** The part of the canvas that is drawn (AdaptiveQuality). */
    drawn?: number[];
    dpr: number;
  };
}

interface ThreeGameTestHooks {
  npcs(): unknown[];
  /** Re-seed the game RNG; all gameplay randomness must flow through it. */
  seed(value: number): void | Promise<void>;
  /** Acknowledge after setup/assets are ready; throw for unknown states. */
  setState(name: string): { state: string } | Promise<{ state: string }>;
  /** Stop simulation/state transitions immediately; keep rendering. Await optional synchronization. */
  setPausedForScreenshot(paused: boolean): void | Promise<void>;
  /** Stabilize ambient/idle visuals without requiring an unpaused simulation tick. */
  setReducedMotion(enabled: boolean): void | Promise<void>;
  /** Hide debug UI before capturing. */
  hideDebugUi(hidden: boolean): void | Promise<void>;
}

interface ToegeunDebug {
  teleport(x: number, z: number): void;
  look(yaw: number, pitch?: number, faceYaw?: number): void;
  stats(): Record<string, unknown>;
  /** Fall asleep now (ends the run as lost, wherever the player is). */
  sleep(): void;
  /** Set the 빡침 gauge (100 = 각성 on the next frame). */
  rage(v: number): void;
  /** Solid things of the player's room within r metres. */
  solids(r?: number): { stuff: string; top: number; x0: number; x1: number; z0: number; z1: number }[];
  /** Every seat of the player's room, with what sitting on it would be. */
  seatKinds(): { x: number; z: number; kind: string; pink: boolean }[];
  people(): { kind: string; state: string; room: string; x: number; z: number; resolved: boolean }[];
  objective(): string;
  autoSit(on: boolean): void;
  seats(): { x: number; z: number; ax: number; az: number }[];
  /** Staging a fight, the body and so on: see installTestHooks(). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [hook: string]: (...args: any[]) => unknown;
}

interface ToegeunAudioDebug {
  /** Last sounds triggered: samples as `s:<file>`, calls by method name, `scene:`/`music:` switches. */
  log: { t: number; e: string }[];
  state(): Record<string, unknown>;
}

interface Window {
  /** ?v=... at the end of every file of a world in a build (vite.config.ts). */
  __WORLDS__?: string;
  /** Files that index.html has asked for already. */
  __EARLY__?: { name: string } & Record<string, Promise<Response>>;
  /** The start button was pressed before the code was there. */
  __PRESSED__?: boolean;
  __TOEGEUN_AUDIO__?: ToegeunAudioDebug;
  __TOEGEUN_DEBUG__?: ToegeunDebug;
  __THREE_GAME_DIAGNOSTICS__?: ThreeGameDiagnostics;
  __THREE_GAME_TEST_HOOKS__?: ThreeGameTestHooks;
}
