/// <reference types="vite/client" />

/** package.json `version`, injected by `define` in vite.config.ts and vitest.config.ts. */
declare const __APP_VERSION__: string;

/** Published every frame by Game.publishDiagnostics(); read by tests and the canvas inspector. */
interface ThreeGameDiagnostics {
  frame: number;
  phase: import('./game/events').GamePhase;
  tool: import('./catalog/tools').ToolId | null;
  rotation: number;
  /** valid/reason mirror hover:changed; a just-placed cell reports valid. */
  hover: { x: number; z: number; valid: boolean; reason: string | null } | null;
  /** Move tool: the carried object and the rotation it would be put down with. */
  selection: { id: number; kind: import('./town/types').ObjectKind; rotation: number } | null;
  /** The active object tool's chosen model and its model count; null for one-model tools. */
  variant: { choice: number; count: number } | null;
  town: import('./town/types').TownStats;
  townName: string;
  /** The town's size and its plot in cells (what the world is drawn for). */
  plot: { size: import('./town/types').TownSize; width: number; depth: number };
  /** Objects in TownState; render.objects is what TownRenderer draws. */
  objects: number;
  render: { objects: number; groundTiles: number; edges: number } & Record<string, number>;
  history: { canUndo: boolean; canRedo: boolean; undoDepth: number; redoDepth: number };
  /** Count of build:invalid events since boot. */
  invalidCount: number;
  camera: import('./interaction/CameraController').CameraPose;
  /** The graphics preset now applied. */
  quality: import('./game/graphics').GraphicsPreset;
  /**
   * preset: applied now; booted: what the page started with (fixes MSAA and the material family).
   * antialias / material: what the page really runs with (the context's attributes; the lit material
   * family in the scene, where 'mixed' is a bug).
   */
  graphics: {
    preset: import('./game/graphics').GraphicsPreset;
    booted: import('./game/graphics').GraphicsPreset;
    reloadRequired: boolean;
    antialias: boolean;
    material: 'standard' | 'lambert' | 'mixed' | 'none';
    maxDpr: number;
    renderScale: number;
    shadowMapSize: number;
    decorFraction: number;
    decorInstances: number;
    skyOctaves: number;
    activeFps: number;
    idleFps: number;
    lampHalos: boolean;
  };
  /** id: the look chosen now; booted: the look the page is drawn in. */
  look: { id: import('./catalog/looks').LookId; booted: import('./catalog/looks').LookId; reloadRequired: boolean };
  audio: {
    muted: boolean;
    volume: number;
    unlocked: boolean;
    loaded: number;
    starts: number;
    music: { enabled: boolean; volume: number; playing: boolean; loaded: boolean; requested: boolean; ducked: boolean; time: number; loops: number; resumedFrom: number | null };
    /** The stadium crowd loop. level: match level × distance (0..1); gain: what the gain node is set to (level × trim × duck; 0 when muted or not playing). */
    crowd: import('./audio/CrowdLoop').CrowdState;
  };
  /** pending: a debounced autosave write is waiting. */
  save: { available: boolean; pending: boolean; lastError: string | null };
  fx: import('./fx/PlacementFx').FxDiagnostics;
  /** Ambient cars. */
  life: import('./life/LifeSystem').LifeDiagnostics;
  birds: import('./life/BirdSystem').BirdDiagnostics;
  /** Ducks on the ponds; optional so older diagnostics readers still type-check. */
  ducks?: import('./life/DuckSystem').DuckDiagnostics;
  /**
   * t: time of day shown (0..1); pinned: a test hook or test state holds it; night: 0 day .. 1 full night;
   * lightsOn: fraction of lit houses; lamps: lampposts NightLights tracks; drawCalls: main-pass calls it adds;
   * stadiums: stadiums it tracks; floodlights: 0..1, how far their floodlights are on.
   */
  daytime: {
    mode: import('./world/dayCycle').TimeMode;
    t: number;
    phase: import('./world/dayCycle').DayPhase;
    pinned: boolean;
    night: number;
    lightsOn: number;
    lamps: number;
    drawCalls: number;
    stadiums: number;
    floodlights: number;
  };
  /**
   * Match nights at the stadium. night: nights begun this session; matchNight: the current one is a match
   * night; playing: lights and crowd are on or fading; forced: the setMatchNight override; level: 0..1 for
   * lights and crowd now; distance: world units from the camera's ground target to the nearest stadium.
   */
  match: import('./life/matchSchedule').MatchDiagnostics & { level: number; stadiums: number; distance: number | null };
  /**
   * Rain showers. kind: the shower in progress; rain / overcast / flash: 0..1 now; phase and remaining: where
   * the schedule is; forced: the setWeather override; streaks / splashes: drops drawn; instances: submitted to the GPU;
   * octave / octaveMix: the lower octave drawn and the upper one's weight, as of the last render; drawCalls: the rain's;
   * surfaceVersion: rebuilds of the splash surface map (where rings land); surfaceWaterTexels: water texels in the last one.
   */
  weather?: import('./weather/weatherSchedule').WeatherDiagnostics & import('./weather/RainLayer').RainDiagnostics;
  /**
   * taken: photos requested while building; developing: one is being framed/encoded.
   * last: the latest photo's JPEG size in px and bytes, capture pixel ratio, capture + encode ms.
   */
  photo: {
    taken: number;
    developing: boolean;
    last: { width: number; height: number; bytes: number; pixelRatio: number; ms: number } | null;
  };
  /** The driven robot; null while nobody drives it. */
  robot?: import('./robot/RobotMode').RobotDiagnostics | null;
  /**
   * targetFps: the loop's cap this frame (0 = display rate); idle: no input, camera glide or tween for
   * FrameBudget.idleAfterS; shadowRenders: sun shadow-map redraws since boot (only when a caster changed).
   */
  perf: { targetFps: number; idle: boolean; shadowRenders: number };
  renderer: {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
  };
  canvas: {
    clientWidth: number;
    clientHeight: number;
    width: number;
    height: number;
    dpr: number;
  };
}

interface ThreeGameTestHooks {
  /** Re-seed the game RNG; all gameplay randomness must flow through it. */
  seed(value: number): void | Promise<void>;
  /** Acknowledges after setup/assets are ready; throws for unknown states (Game.TEST_STATES). */
  setState(name: string): { state: string } | Promise<{ state: string }>;
  /**
   * Loads a town (a SavedTown, as in a town file's `town`) as a test state: same reseed, pinned clock and
   * autosave-off as setState. The save is repaired like any other (parseSave), so compare the returned
   * counts with what was sent; throws when it cannot be read.
   */
  loadTown(save: unknown): Promise<{ objects: number; edges: number }>;
  /** Stops simulation/state transitions immediately; keeps rendering. */
  setPausedForScreenshot(paused: boolean): void | Promise<void>;
  /** Stabilize ambient/idle visuals without requiring an unpaused simulation tick. */
  setReducedMotion(enabled: boolean): void | Promise<void>;
  hideDebugUi(hidden: boolean): void | Promise<void>;
  /** CSS client coordinates of a grid cell centre, so bots can click real cells with real input. */
  cellToClient(x: number, z: number): { x: number; y: number };
  /** Moves the camera to a pose at once. */
  setCameraPose(pose: { targetX: number; targetZ: number; azimuth: number; polar: number; distance: number }): void;
  /**
   * Pin the time of day (0..1; 0.55 = afternoon, 0.82 = night) and apply it at once, even while
   * paused for a screenshot. null releases the pin (Auto/Day/Night resume). Test states pin too.
   */
  setTimeOfDay(t: number | null): void;
  /** Puts the driven robot at a world position, facing `heading` (0 = +z); throws unless it is being driven. */
  placeRobot(x: number, z: number, heading: number): void;
  /**
   * Launches a flock of birds now, any time of day: 'pigeon' | 'starling' | 'goose' | 'gull',
   * or a species picked by the flock stream. Returns the number of birds (0 when the sky is full).
   * Test states switch spontaneous flocks off until a reload, so this is how tests get birds.
   */
  spawnFlock(species?: string): number;
  /**
   * Stadium match night override: true = a match at full level (lights and crowd, once it is dark),
   * false = none, null = the schedule (every other night). A pinned clock runs no schedule, so tests
   * get a match only through this.
   */
  setMatchNight(on: boolean | null): void;
  /**
   * Weather override, applied at once: 'light' | 'rain' | 'storm' holds that rain, 'clear' holds dry skies,
   * null returns to the schedule. Test states switch spontaneous showers off until a reload.
   */
  setWeather?(kind: string | null): void;
}

interface Window {
  __THREE_GAME_DIAGNOSTICS__?: ThreeGameDiagnostics;
  __THREE_GAME_TEST_HOOKS__?: ThreeGameTestHooks;
}
