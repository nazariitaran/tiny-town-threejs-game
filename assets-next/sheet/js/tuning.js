// Sliders over a driver's tuning. The values are kept in this browser until they are reset.
import { h, toast } from './dom.js';

const KEY = 'tt-sheet-drive-tuning';
/** name, label, from, to, step, unit */
const SLIDERS = [
  ['speed', 'Top speed', 1, 10, 0.1, 'm/s'],
  ['pull', 'Motor strength', 1, 12, 0.1, 'm/s²'],
  ['brake', 'Brakes', 0.5, 7, 0.1, 'm/s²'],
  ['steer', 'Steering', 0.8, 3, 0.05, 'm/s'],
  ['corner', 'Cornering at speed', 3, 12, 0.1, 'm/s²'],
  ['grip', 'Track grip', 0.2, 1.4, 0.05, ''],
  ['bounce', 'Spring stiffness', 0.8, 3, 0.05, 'Hz'],
  ['sway', 'Lean stiffness', 0.7, 2.5, 0.05, 'Hz'],
  ['damping', 'Damping', 0.1, 1, 0.05, ''],
  ['hop', 'Tap jump', 0.2, 1, 0.05, 'm'],
  ['leap', 'Hold jump', 0.6, 2.2, 0.05, 'm'],
  ['airPush', 'Push in the air', 0, 6, 0.5, 'm/s²'],
  ['boost', 'Booster thrust', 2, 20, 0.5, 'm/s²'],
  ['boostSpeed', 'Boosted speed', 4, 20, 0.5, 'm/s'],
  ['tank', 'Fuel lasts', 1, 15, 0.5, 's'],
  ['refill', 'Refill takes', 0.5, 10, 0.5, 's'],
];

export function savedTuning() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return Object.fromEntries(SLIDERS.filter(([name]) => Number.isFinite(saved?.[name])).map(([name, , lo, hi]) => [name, Math.min(hi, Math.max(lo, saved[name]))]));
  } catch {
    return {};
  }
}
function save(values) {
  try {
    localStorage.setItem(KEY, JSON.stringify(values));
  } catch {
    /* a private window: the values last until the page closes */
  }
}

/** defaults: the driver's own values. onChange gets what differs from them, or everything after a reset. */
export function tuningPanel(defaults, onChange) {
  let values = savedTuning();
  const rows = SLIDERS.map(([name, label, min, max, step, unit]) => {
    const digits = step < 0.1 ? 2 : 1;
    const out = h('output');
    const input = h('input', {
      type: 'range', min, max, step, 'aria-label': label,
      oninput: () => {
        values[name] = Number(input.value);
        show();
        save(values);
        onChange({ [name]: values[name] });
      },
      // Give the arrow keys back to the robot after a drag.
      onpointerup: () => input.blur(),
    });
    const show = () => {
      const value = values[name] ?? defaults[name];
      input.value = value;
      out.textContent = `${value.toFixed(digits)}${unit ? ` ${unit}` : ''}`;
      row.toggleAttribute('data-changed', Math.abs(value - defaults[name]) > 1e-6);
    };
    const row = h('label.tune', h('span', label), input, out);
    show();
    return { row, show };
  });
  return h(
    'details.tuning',
    h('summary', 'Tune the feel'),
    h('div.tuning-grid', rows.map((r) => r.row)),
    h(
      'div.toolbar',
      h('button.tool', { type: 'button', onclick: () => {
        values = {};
        save(values);
        for (const r of rows) r.show();
        onChange({ ...defaults });
      } }, 'Back to defaults'),
      h('button.tool', { type: 'button', onclick: async () => {
        const text = JSON.stringify({ ...Object.fromEntries(SLIDERS.map(([name]) => [name, defaults[name]])), ...values });
        try {
          await navigator.clipboard.writeText(text);
          toast('Values copied');
        } catch {
          toast(text, 8000);
        }
      } }, 'Copy values'),
    ),
  );
}
