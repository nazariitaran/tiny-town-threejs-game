// Choices that should survive a reload and follow the reviewer from model to model.
const KEY = 'tt-sheet-prefs';
const DEFAULTS = { lighting: 'game', viewerGround: 'studio', townGround: 'flat' };
const ALLOWED = { lighting: ['game', 'proposed'], viewerGround: ['studio', 'grass', 'textured'], townGround: ['flat', 'textured'] };

let prefs = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const [name, values] of Object.entries(ALLOWED)) if (values.includes(saved?.[name])) prefs[name] = saved[name];
} catch {
  /* keep the defaults */
}

export const getPref = (name) => prefs[name];

export function setPref(name, value) {
  if (!ALLOWED[name]?.includes(value)) return;
  prefs = { ...prefs, [name]: value };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* a private window: the choice lasts until the page closes */
  }
}
