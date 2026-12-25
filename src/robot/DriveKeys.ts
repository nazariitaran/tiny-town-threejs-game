/** The keys that drive the robot. They go no further while it is driven, so none of them also pans the town. */
import type { RobotInput } from './physics';

const KEYS: Readonly<Record<string, 'ahead' | 'back' | 'left' | 'right' | 'jump' | 'boost'>> = {
  ArrowUp: 'ahead',
  KeyW: 'ahead',
  ArrowDown: 'back',
  KeyS: 'back',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
};

export class DriveKeys {
  /** One object, rewritten on every key. */
  readonly input: RobotInput = { drive: 0, turn: 0, jump: false, boost: false };
  private readonly held = new Set<string>();

  constructor(private readonly leave: () => void) {}

  attach(): void {
    this.release();
    window.addEventListener('keydown', this.onDown, { capture: true });
    window.addEventListener('keyup', this.onUp, { capture: true });
    window.addEventListener('blur', this.release);
  }

  detach(): void {
    this.release();
    window.removeEventListener('keydown', this.onDown, { capture: true });
    window.removeEventListener('keyup', this.onUp, { capture: true });
    window.removeEventListener('blur', this.release);
  }

  private readonly onDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Escape') {
      this.swallow(event);
      if (!event.repeat) this.leave();
      return;
    }
    if (!KEYS[event.code]) return;
    this.swallow(event);
    this.held.add(event.code);
    this.apply();
  };

  private readonly onUp = (event: KeyboardEvent): void => {
    if (!this.held.delete(event.code)) return;
    this.swallow(event);
    this.apply();
  };

  private readonly release = (): void => {
    this.held.clear();
    this.apply();
  };

  private swallow(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  private apply(): void {
    const on = (what: (typeof KEYS)[string]): number => {
      for (const code of this.held) if (KEYS[code] === what) return 1;
      return 0;
    };
    this.input.drive = on('ahead') - on('back');
    this.input.turn = on('left') - on('right');
    this.input.jump = on('jump') === 1;
    this.input.boost = on('boost') === 1;
  }
}
