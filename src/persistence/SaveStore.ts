/**
 * localStorage persistence: the town save with a debounced autosave, the player settings and the music position.
 *
 * Never throws: a missing or blocked localStorage (private mode, sandboxed iframe), quota errors and
 * corrupted JSON are absorbed and reported via return values and `lastError`.
 *
 * Autosave writes `debounceMs` after the last 'town:changed' or rename. Cause 'load' never schedules a
 * write; 'reset' cancels any pending write and clears the save, so an empty plot is never offered as "Continue".
 */
import { parseMusicPosition, type MusicPosition } from '../audio/musicPosition';
import { LEGACY_SAVE_STORAGE_KEY, MUSIC_POSITION_STORAGE_KEY, SAVE_STORAGE_KEY, SETTINGS_STORAGE_KEY, UNREADABLE_SAVE_STORAGE_KEY } from '../game/config';
import { DEFAULT_LOOK, isLookId, type LookId } from '../catalog/looks';
import { DEFAULT_GRAPHICS, isGraphicsPreset, type GraphicsPreset } from '../game/graphics';
import type { GameBus } from '../game/events';
import { isNewerSaveError, parseSave, type ParseOptions } from '../town/serialize';
import type { SavedTown } from '../town/types';
import { TIME_MODES, type TimeMode } from '../world/dayCycle';
import { isRainMode, type RainMode } from '../weather/weatherSchedule';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface GameSettings {
  muted: boolean;
  /** Master, 0..1. */
  volume: number;
  grid: boolean;
  /** The frame-rate counter in the corner. */
  fps: boolean;
  music: boolean;
  /** 0..1, under the master volume. */
  musicVolume: number;
  /** The time of day itself is never saved. */
  timeMode: TimeMode;
  rainMode: RainMode;
  graphics: GraphicsPreset;
  look: LookId;
}

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  muted: false,
  volume: 0.8,
  grid: true,
  fps: false,
  music: true,
  musicVolume: 0.5,
  timeMode: 'auto',
  rainMode: 'auto',
  graphics: DEFAULT_GRAPHICS,
  look: DEFAULT_LOOK,
};

const isTimeMode = (value: unknown): value is TimeMode => (TIME_MODES as readonly unknown[]).includes(value);

export const AUTOSAVE_DEBOUNCE_MS = 1000;

type TimerHandle = unknown;

export interface TimerApi {
  setTimeout(callback: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
}

export interface SaveStoreOptions {
  /** Omit for window.localStorage (if usable); null disables persistence. */
  storage?: StorageLike | null;
  saveKey?: string;
  settingsKey?: string;
  musicPositionKey?: string;
  /** Plot the save is clamped to on read. */
  plot?: ParseOptions;
  timers?: TimerApi;
  /** Clock for 'save:written'. */
  now?: () => number;
}

/** window.localStorage if it exists and accepts a write, else null. */
function detectLocalStorage(): StorageLike | null {
  try {
    const storage = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (!storage || typeof storage.setItem !== 'function') return null;
    const probe = 'tiny-town:probe';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

const errorText = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

export interface UnreadableSave {
  text: string;
  /** Written by a newer release, as opposed to damaged or too old. */
  newer: boolean;
}

export class SaveStore {
  /** False ignores town changes entirely (no writes; a reset doesn't clear the save), e.g. while a test state is shown. */
  autosaveEnabled = true;
  /** Cleared by the next successful write. */
  lastError: string | null = null;

  private readonly storage: StorageLike | null;
  private readonly saveKey: string;
  /** Where a save may be, the one to use first. */
  private readonly saveKeys: readonly string[];
  private readonly settingsKey: string;
  private readonly musicPositionKey: string;
  private readonly plot: ParseOptions;
  private readonly timers: TimerApi;
  private readonly now: () => number;

  private bus: GameBus | null = null;
  private snapshot: (() => SavedTown) | null = null;
  private debounceMs = AUTOSAVE_DEBOUNCE_MS;
  private timer: TimerHandle | null = null;
  /** The save key holds what this store wrote, so there is nothing unreadable in it to keep. */
  private ownsSave = false;
  private unsubscribe: (() => void) | null = null;

  constructor(options: SaveStoreOptions = {}) {
    this.storage = options.storage === undefined ? detectLocalStorage() : options.storage;
    this.saveKey = options.saveKey ?? SAVE_STORAGE_KEY;
    this.saveKeys = [this.saveKey, LEGACY_SAVE_STORAGE_KEY, UNREADABLE_SAVE_STORAGE_KEY];
    this.settingsKey = options.settingsKey ?? SETTINGS_STORAGE_KEY;
    this.musicPositionKey = options.musicPositionKey ?? MUSIC_POSITION_STORAGE_KEY;
    this.plot = options.plot ?? {};
    this.timers = options.timers ?? {
      setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
      clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>),
    };
    this.now = options.now ?? (() => Date.now());
  }

  get available(): boolean {
    return this.storage !== null;
  }

  get pending(): boolean {
    return this.timer !== null;
  }

  has(): boolean {
    return this.read() !== null;
  }

  /** Null if absent or unusable. */
  read(): SavedTown | null {
    const text = this.storedText();
    if (text === null) return null;
    const parsed = parseSave(text, this.plot);
    if (parsed instanceof Error) {
      this.lastError = parsed.message;
      return null;
    }
    return parsed;
  }

  /** The stored save when it can't be read, for the player to download; null when it can, or there is none. */
  unreadable(): UnreadableSave | null {
    const text = this.storedText();
    if (text === null) return null;
    const parsed = parseSave(text, this.plot);
    return parsed instanceof Error ? { text, newer: isNewerSaveError(parsed) } : null;
  }

  /** Returns false and sets lastError on quota or serialization errors. */
  write(save: SavedTown): boolean {
    if (!this.storage) return false;
    let text: string;
    try {
      text = JSON.stringify(save);
    } catch (error) {
      this.lastError = errorText(error);
      return false;
    }
    if (!this.ownsSave) this.setAsideUnreadable();
    if (!this.setItem(this.saveKey, text)) return false;
    this.ownsSave = true;
    this.lastError = null;
    this.bus?.emit('save:written', { at: this.now() });
    return true;
  }

  /** Keeps the settings and a save that can't be read; cancels any pending autosave. */
  clear(): void {
    this.cancelPending();
    if (!this.storage) return;
    const kept = this.saveKeys.map((key) => this.getItem(key)).find((text) => text !== null && parseSave(text, this.plot) instanceof Error);
    for (const key of this.saveKeys) this.removeItem(key);
    if (kept) this.setItem(UNREADABLE_SAVE_STORAGE_KEY, kept);
    this.ownsSave = false;
  }

  private storedText(): string | null {
    for (const key of this.saveKeys) {
      const text = this.getItem(key);
      if (text !== null) return text;
    }
    return null;
  }

  /** Frees the save's own key first: storage may have no room for two copies. */
  private setAsideUnreadable(): void {
    const text = this.getItem(this.saveKey);
    if (!text || !(parseSave(text, this.plot) instanceof Error)) return;
    this.removeItem(this.saveKey);
    this.setItem(UNREADABLE_SAVE_STORAGE_KEY, text);
  }

  /** Calling again replaces the previous subscription. */
  attachAutosave(bus: GameBus, snapshot: () => SavedTown, debounceMs = AUTOSAVE_DEBOUNCE_MS): void {
    this.detachAutosave();
    this.bus = bus;
    this.snapshot = snapshot;
    this.debounceMs = debounceMs;
    const offChanged = bus.on('town:changed', ({ cause }) => {
      if (cause === 'load') return;
      if (!this.autosaveEnabled) return;
      if (cause === 'reset') this.clear();
      else this.schedule();
    });
    const offNamed = bus.on('town:named', ({ cause }) => {
      if (cause === 'rename' && this.autosaveEnabled) this.schedule();
    });
    this.unsubscribe = () => {
      offChanged();
      offNamed();
    };
  }

  detachAutosave(): void {
    this.cancelPending();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.snapshot = null;
    this.bus = null;
  }

  /** Writes a pending autosave now (e.g. on 'pagehide'); returns whether a write happened. */
  flush(): boolean {
    if (this.timer === null) return false;
    this.cancelPending();
    return this.writeSnapshot();
  }

  cancelPending(): void {
    if (this.timer === null) return;
    this.timers.clearTimeout(this.timer);
    this.timer = null;
  }

  /** False until a look is set: until then `getSettings` gives the default one. */
  get hasLook(): boolean {
    try {
      return isLookId((JSON.parse(this.getItem(this.settingsKey) ?? 'null') as { look?: unknown } | null)?.look);
    } catch {
      return false;
    }
  }

  /** Invalid fields fall back to DEFAULT_SETTINGS. */
  getSettings(): GameSettings {
    const settings: GameSettings = { ...DEFAULT_SETTINGS };
    const text = this.getItem(this.settingsKey);
    if (text === null) return settings;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      this.lastError = 'Settings are not valid JSON';
      return settings;
    }
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return settings;
    const r = raw as Record<string, unknown>;
    if (typeof r.muted === 'boolean') settings.muted = r.muted;
    if (typeof r.volume === 'number' && Number.isFinite(r.volume)) settings.volume = Math.min(1, Math.max(0, r.volume));
    if (typeof r.grid === 'boolean') settings.grid = r.grid;
    if (typeof r.fps === 'boolean') settings.fps = r.fps;
    if (typeof r.music === 'boolean') settings.music = r.music;
    if (typeof r.musicVolume === 'number' && Number.isFinite(r.musicVolume)) settings.musicVolume = Math.min(1, Math.max(0, r.musicVolume));
    if (isTimeMode(r.timeMode)) settings.timeMode = r.timeMode;
    if (isRainMode(r.rainMode)) settings.rainMode = r.rainMode;
    if (isGraphicsPreset(r.graphics)) settings.graphics = r.graphics;
    if (isLookId(r.look)) settings.look = r.look;
    return settings;
  }

  /** Stores every setting, but the look only once one has been set (`hasLook`). */
  setSettings(patch: Partial<GameSettings>): GameSettings {
    const hasLook = this.hasLook || isLookId(patch.look);
    const next = { ...this.getSettings() };
    if (typeof patch.muted === 'boolean') next.muted = patch.muted;
    if (typeof patch.volume === 'number' && Number.isFinite(patch.volume)) next.volume = Math.min(1, Math.max(0, patch.volume));
    if (typeof patch.grid === 'boolean') next.grid = patch.grid;
    if (typeof patch.fps === 'boolean') next.fps = patch.fps;
    if (typeof patch.music === 'boolean') next.music = patch.music;
    if (typeof patch.musicVolume === 'number' && Number.isFinite(patch.musicVolume)) next.musicVolume = Math.min(1, Math.max(0, patch.musicVolume));
    if (isTimeMode(patch.timeMode)) next.timeMode = patch.timeMode;
    if (isRainMode(patch.rainMode)) next.rainMode = patch.rainMode;
    if (isGraphicsPreset(patch.graphics)) next.graphics = patch.graphics;
    if (isLookId(patch.look)) next.look = patch.look;
    this.setItem(this.settingsKey, JSON.stringify(hasLook ? next : { ...next, look: undefined }));
    return next;
  }

  getMusicPosition(): MusicPosition | null {
    const text = this.getItem(this.musicPositionKey);
    if (text === null) return null;
    try {
      return parseMusicPosition(JSON.parse(text));
    } catch {
      return null;
    }
  }

  /** An invalid position is ignored. */
  setMusicPosition(position: MusicPosition): void {
    const valid = parseMusicPosition(position);
    if (valid) this.setItem(this.musicPositionKey, JSON.stringify(valid));
  }

  dispose(): void {
    this.detachAutosave();
  }

  private schedule(): void {
    this.cancelPending();
    this.timer = this.timers.setTimeout(() => {
      this.timer = null;
      if (this.autosaveEnabled) this.writeSnapshot();
    }, this.debounceMs);
  }

  private writeSnapshot(): boolean {
    if (!this.snapshot) return false;
    let save: SavedTown;
    try {
      save = this.snapshot();
    } catch (error) {
      this.lastError = errorText(error);
      return false;
    }
    return this.write(save);
  }

  private getItem(key: string): string | null {
    if (!this.storage) return null;
    try {
      return this.storage.getItem(key);
    } catch (error) {
      this.lastError = errorText(error);
      return null;
    }
  }

  private removeItem(key: string): void {
    try {
      this.storage?.removeItem(key);
    } catch (error) {
      this.lastError = errorText(error);
    }
  }

  private setItem(key: string, value: string): boolean {
    if (!this.storage) return false;
    try {
      this.storage.setItem(key, value);
      return true;
    } catch (error) {
      // QuotaExceededError, SecurityError, …
      this.lastError = errorText(error);
      return false;
    }
  }
}
