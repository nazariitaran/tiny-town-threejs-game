// One model: its renders, the designer's notes, numbers against the current model, the live viewer and the review.
import { h, icon, fmtBytes, fmtInt, fmtRatio, fmtUnits, isTyping, toast } from './dom.js';
import { ROOT, assetPath, categoryTitle } from './data.js';
import { tuningPanel } from './tuning.js';
import { LIGHTING_LABELS, LIGHTING_NOTE } from './lighting.js';
import { noteOf, setNote, setStatus, statusLabel, statusOf, STATUSES, updatedOf } from './review.js';
import { lightboxOpen, openLightbox } from './lightbox.js';

const TURNAROUND = [
  ['front', 'Front'],
  ['right', 'Right'],
  ['back', 'Back'],
  ['left', 'Left'],
  ['top', 'Top'],
  ['low', 'Low angle'],
  ['wire', 'Wireframe'],
];

const sizeText = (size) => (size ? `${fmtUnits(size[0])} × ${fmtUnits(size[1])} × ${fmtUnits(size[2])}` : '–');

function materialList(model) {
  if (!model.materials.length) return '–';
  return h(
    'span.material-list',
    model.materials.map((name) => h('a', { href: `#/materials/${encodeURIComponent(name)}`, title: `${name} on the Materials page` }, name === 'tt-palette' ? 'palette' : name)),
  );
}

function numbersTable(model) {
  const currents = model.currentLive.slice(0, 3);
  const more = model.currentLive.length - currents.length;
  const missing = model.current.filter((c) => c.missing).map((c) => c.id);
  const head = h('tr', h('th', { scope: 'col' }, h('span.visually-hidden', 'Measure')), h('th', { scope: 'col' }, 'Rebuilt'));
  for (const c of currents) head.append(h('th', { scope: 'col' }, 'Current', h('span.th-sub', c.id)));

  const row = (label, rebuilt, current, note) => {
    const tr = h('tr', h('th', { scope: 'row' }, label), h('td', rebuilt));
    currents.forEach((c, i) => tr.append(h('td', { dataset: note ? { cell: `${note}:${c.id}` } : null }, current ? current(c, i) : '–')));
    return tr;
  };
  const withRatio = (value, base, format) => [format(value), base ? h('span.ratio', fmtRatio(value, base)) : null];
  const first = currents[0];

  const body = h(
    'tbody',
    row('Triangles', withRatio(model.triangles, first?.triangles, fmtInt), (c) => fmtInt(c.triangles)),
    row('Vertices', fmtInt(model.vertices), () => '…', 'vertices'),
    row('File size', withRatio(model.bytes, first?.bytes, fmtBytes), (c) => fmtBytes(c.bytes)),
    row('Meshes · materials', model.materials.length ? `${model.clips.length ? 3 : 1} · ${fmtInt(model.materials.length)}` : '–', (c) => `${fmtInt(c.meshes)} · ${fmtInt(c.materials)}`),
    row('Draw calls', model.materials.length ? fmtInt(model.drawCalls ?? model.materials.length) : '–', (c) => fmtInt(c.materials)),
    row('Materials', materialList(model), null),
    row('Size (w × h × d)', sizeText(model.size), () => '…', 'size'),
    row(
      'Footprint',
      model.footprint ? `${model.footprint[0]} × ${model.footprint[1]} cells` : 'No lot',
      () => (model.footprint ? 'same lot' : '–'),
    ),
    row('Fits its lot', model.fits == null ? '–' : model.fits ? 'Yes' : h('span.warn', 'No, it pokes out'), null),
    row('Faces culled', model.stats?.culled != null ? fmtInt(model.stats.culled) : '–', null),
    model.clips.length ? row('Joints', fmtInt(model.joints), null) : null,
    model.clips.length ? row('Clips', model.clips.map((c) => `${c.name}, ${c.duration} s${c.loop ? ' loop' : ''}`).join(' · '), null) : null,
    row('Ground', model.ground ? 'Stands on the ground' : 'Ground piece or floating', null),
  );
  const table = h('table.numbers', h('thead', head), body);
  const notes = [];
  if (!model.current.length) notes.push('The manifest lists no current model for it, so there is nothing to compare with.');
  if (missing.length) notes.push(`Listed as replaced but not in the game’s catalog: ${missing.join(', ')}.`);
  if (more > 0) notes.push(`It also replaces ${more} more: ${model.currentLive.slice(3).map((c) => c.id).join(', ')}.`);
  return h('div.numbers-wrap', table, notes.map((text) => h('p.numbers-note', text)));
}

/** Fills the current models' vertex count and size, which the manifest does not carry, from the loaded GLBs. */
async function fillCurrentNumbers(root, model, alive) {
  const { loadCurrent } = await import('./stage.js');
  for (const spec of model.currentLive.slice(0, 3)) {
    try {
      const template = await loadCurrent(spec);
      if (!alive()) return;
      const size = template.bounds.max.clone().sub(template.bounds.min);
      const vertices = template.parts.reduce((sum, part) => sum + part.geometry.getAttribute('position').count, 0);
      const set = (name, text) => {
        const cell = root.querySelector(`[data-cell="${name}:${CSS.escape(spec.id)}"]`);
        if (cell) cell.textContent = text;
      };
      set('vertices', fmtInt(vertices));
      set('size', sizeText([size.x, size.y, size.z]));
    } catch {
      /* the viewer reports a model that does not load */
    }
  }
}

export function mountModel(root, ctx, id) {
  let data = ctx.data;
  const model = data.byId.get(id);
  if (!model) {
    root.append(
      h(
        'section.missing',
        h('h1', 'No such model'),
        h('p.lede', `“${id}” is not in the manifest. It may not be published yet, or its id changed.`),
        h('p', h('a.link', { href: '#/' }, 'Back to all models')),
      ),
    );
    return { title: 'Model not found' };
  }

  let alive = true;
  let viewer = null;
  const stamp = model.bytes;
  const neighbours = () => {
    const list = data.models;
    const at = list.findIndex((m) => m.id === id);
    return { at, total: list.length, prev: list[at - 1] || null, next: list[at + 1] || null };
  };

  // --- head: crumbs, previous / next
  const pager = h('div.pager');
  function renderPager() {
    const { at, total, prev, next } = neighbours();
    const link = (m, dir) =>
      m
        ? h('a.pager-link', { href: `#/model/${encodeURIComponent(m.id)}`, rel: dir, title: `${dir === 'prev' ? 'Previous' : 'Next'}: ${m.title}` }, dir === 'prev' ? icon('left') : null, h('span', m.title), dir === 'next' ? icon('right') : null)
        : h('span.pager-link.is-off', { 'aria-hidden': 'true' }, dir === 'prev' ? icon('left') : null, h('span', dir === 'prev' ? 'First model' : 'Last model'), dir === 'next' ? icon('right') : null);
    pager.replaceChildren(link(prev, 'prev'), h('span.pager-count', `${at + 1} of ${total}`), link(next, 'next'));
  }
  renderPager();

  const crumbs = h('nav.crumbs', { 'aria-label': 'Where you are' }, h('a', { href: '#/' }, 'All models'), h('span.crumb-sep', { 'aria-hidden': 'true' }, '/'), h('span', categoryTitle(model.category)));

  // --- renders
  const shots = [];
  if (model.renders.hero) shots.push({ src: assetPath(model.renders.hero, stamp), caption: `${model.title}: hero` });
  const strip = h('ul.turnaround');
  const dropTurn = (img) => {
    img.closest('li').remove();
    if (!strip.children.length) strip.closest('section')?.remove();
  };
  for (const [key, label] of TURNAROUND) {
    if (!model.renders[key]) continue;
    const src = assetPath(model.renders[key], stamp);
    const index = shots.length;
    shots.push({ src, caption: `${model.title}: ${label.toLowerCase()}`, dark: key === 'wire' });
    strip.append(
      h(
        'li',
        h(
          'button.turn',
          { type: 'button', onclick: () => openLightbox(shots, index), 'aria-label': `${label} view, enlarge`, dataset: { view: key } },
          h('img', { src, alt: '', loading: 'lazy', width: 600, height: 600, onerror: (event) => dropTurn(event.target) }),
          h('span.turn-label', label),
        ),
      ),
    );
  }
  const hero = model.renders.hero
    ? h(
        'button.hero',
        { type: 'button', onclick: () => openLightbox(shots, 0), 'aria-label': 'Hero render, enlarge' },
        h('img', {
          src: assetPath(model.renders.hero, stamp),
          alt: `${model.title}, hero render`,
          width: 900,
          height: 900,
          onerror: (event) => event.target.closest('.hero').replaceWith(h('div.hero.hero-blank', 'The hero render is missing.')),
        }),
      )
    : h('div.hero.hero-blank', 'No hero render yet.');

  // --- review
  const verdicts = h('div.verdicts', { role: 'group', 'aria-label': 'Verdict' });
  const saveState = h('span.save-state', { 'aria-live': 'polite' });
  const note = h('textarea.note', { rows: 3, placeholder: 'A note for the modeller: what to keep, what to change', 'aria-label': 'Review note', value: noteOf(id) });
  let noteTimer = 0;
  let lastSavedNote = noteOf(id);

  function renderVerdicts() {
    const status = statusOf(id);
    verdicts.dataset.status = status || 'undecided';
    verdicts.replaceChildren(
      ...STATUSES.map((s) =>
        h(
          'button.verdict',
          { type: 'button', 'aria-pressed': String(status === s.id), dataset: { status: s.id }, onclick: () => choose(s.id), title: `${s.verb} (${s.key})` },
          icon(s.icon),
          h('span', s.verb),
          h('kbd', s.key),
        ),
      ),
    );
    const updated = updatedOf(id);
    if (!saveState.dataset.busy) {
      saveState.textContent = status || noteOf(id) ? `${statusLabel(status)}${updated ? `, saved ${new Date(updated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}` : 'Not reviewed yet';
    }
  }

  async function choose(status) {
    const next = statusOf(id) === status ? null : status;
    try {
      await setStatus(id, next);
    } catch (error) {
      toast(`${error.message} Is the sheet's server still running?`, 5000);
    }
  }

  async function saveNote() {
    clearTimeout(noteTimer);
    if (note.value === lastSavedNote) return;
    const value = note.value;
    saveState.dataset.busy = 'true';
    saveState.textContent = 'Saving…';
    try {
      await setNote(id, value);
      lastSavedNote = value;
      delete saveState.dataset.busy;
      renderVerdicts();
    } catch (error) {
      delete saveState.dataset.busy;
      saveState.textContent = 'Not saved';
      toast(`${error.message} Is the sheet's server still running?`, 5000);
    }
  }
  note.addEventListener('input', () => {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(saveNote, 500);
  });
  note.addEventListener('blur', saveNote);
  renderVerdicts();

  const review = h(
    'section.review',
    { 'aria-label': 'Review' },
    verdicts,
    note,
    h('p.review-foot', saveState, h('span.keys', h('kbd', 'N'), ' note ', h('kbd', '←'), h('kbd', '→'), ' previous / next')),
  );

  // --- live viewer
  const host = h('div.viewer', { dataset: { look: 'studio' } });
  const toggles = {};
  const toggle = (name, label, { on = true, off = false, title } = {}) => {
    const button = h('button.tool', { type: 'button', 'aria-pressed': 'false', title, onclick: () => viewer?.set(name, viewer.state[name] === on ? off : on) }, label);
    toggles[name] = { button, on };
    return button;
  };
  const segment = (name, options, label) => {
    const buttons = options.map(([value, text]) => h('button.tool', { type: 'button', 'aria-pressed': 'false', onclick: () => viewer?.set(name, value), dataset: { value: String(value) } }, text));
    toggles[name] = { buttons };
    return h('div.segment', { role: 'group', 'aria-label': label }, buttons);
  };
  const canCompare = model.currentLive.length > 0;
  const compare = toggle('compare', canCompare ? 'Beside the current model' : 'No current model to compare', { title: 'Show the model it replaces on the same ground, at the game’s scale' });
  compare.disabled = !canCompare;
  const toolbar = h(
    'div.toolbar',
    { role: 'toolbar', 'aria-label': 'Viewer' },
    compare,
    segment('night', [[false, 'Day'], [true, 'Night']], 'Time of day'),
    segment('ground', [['studio', 'Studio'], ['grass', 'Game grass'], ['textured', 'Textured grass (proposed)']], 'Ground'),
    segment('lighting', [['game', LIGHTING_LABELS.game], ['proposed', LIGHTING_LABELS.proposed]], 'Lighting'),
    toggle('wire', 'Wireframe'),
    toggle('footprint', 'Footprint'),
    toggle('rotate', 'Auto-rotate'),
    h('button.tool', { type: 'button', onclick: () => viewer?.reset() }, icon('reset'), 'Reset view'),
  );
  const scrub = h('input.scrub', { type: 'range', min: 0, max: 1, step: 0.001, value: 0, 'aria-label': 'Position in the clip', oninput: () => viewer?.seek(Number(scrub.value)) });
  const clock = h('span.scrub-time', { 'aria-hidden': 'true' });
  const soundButton = model.drive ? toggle('sound', 'Sound', { title: 'Motor, tracks and jump, while driving' }) : null;
  const obstacleButton = model.drive ? toggle('obstacles', 'Obstacles', { title: 'Blocks, cars and a bus shelter to climb; the robot goes back to the start' }) : null;
  const cameraPick = model.drive ? segment('camera', [['chase', 'Follow'], ['free', 'Free camera']], 'Camera') : null;
  const bladePick = model.drive ? segment('blades', [['off', 'No blades'], ['medium', 'Medium'], ['high', 'High']], 'Grass blades') : null;
  const tuning = h('div', { hidden: true });
  if (model.drive) {
    import(`${ROOT}${model.drive}`).then(({ TUNING }) => tuning.append(tuningPanel(TUNING, (changes) => viewer?.tune(changes))));
  }
  const motionBar = model.clips.length
    ? h(
        'div.toolbar.motion',
        { role: 'toolbar', 'aria-label': 'Animation' },
        segment('clip', [...model.clips.map((c) => [c.name, c.name.charAt(0).toUpperCase() + c.name.slice(1)]), ['rest', 'Rest pose'], ...(model.drive ? [['drive', 'Drive']] : [])], 'Clip'),
        segment('playing', [[true, 'Play'], [false, 'Pause']], 'Playback'),
        segment('speed', [[0.25, '¼ speed'], [0.5, '½ speed'], [1, 'Full speed']], 'Speed'),
        soundButton,
        obstacleButton,
        cameraPick,
        bladePick,
        scrub,
        clock,
      )
    : '';
  const driveHint = h(
    'p.drive-hint',
    { hidden: true },
    h('kbd', '↑'), h('kbd', '↓'), ' drive and reverse, ', h('kbd', '←'), h('kbd', '→'), ' turn (on the spot when standing), ', h('kbd', 'Space'), ' jump: a tap is a hop, holding it leaps higher, ', h('kbd', 'Shift'), ' hold to fire the boosters, in the air too. Swerve hard at full boost and it can fall over; it gets up by itself. Drag to look around, scroll to move the camera closer or away. Reset view puts the robot back at the start.',
  );
  const syncTime = (time, duration) => {
    scrub.disabled = !duration;
    if (duration) scrub.max = duration;
    if (document.activeElement !== scrub || viewer?.state.playing) scrub.value = time;
    clock.textContent = duration ? `${time.toFixed(2)} / ${duration.toFixed(2)} s` : '';
  };
  const syncTools = (state) => {
    driveHint.hidden = state.clip !== 'drive';
    for (const el of [soundButton, obstacleButton, cameraPick, tuning]) if (el) el.hidden = state.clip !== 'drive';
    if (bladePick) bladePick.hidden = state.clip !== 'drive' || state.ground !== 'textured';
    for (const [name, entry] of Object.entries(toggles)) {
      if (entry.button) entry.button.setAttribute('aria-pressed', String(state[name] === entry.on));
      else for (const button of entry.buttons) button.setAttribute('aria-pressed', String(String(state[name]) === button.dataset.value));
    }
  };

  root.append(
    h('div.model-top', crumbs, pager),
    h(
      'div.model-head',
      hero,
      h('div.model-info', h('h1', model.title), h('p.model-id', model.id, model.source ? h('span', ` · ${model.source}`) : null), model.notes ? h('p.notes', model.notes) : null, review, numbersTable(model)),
    ),
    strip.children.length ? h('section.turnaround-section', h('h2', 'Turnaround'), strip) : '',
    h(
      'section.live',
      h('div.live-head', h('h2', 'Live model'), h('p.live-hint', 'The published GLB with its own materials, under the game’s sun, sky light and tone mapping. Drag to orbit, scroll to zoom, right-drag to pan.')),
      motionBar,
      driveHint,
      toolbar,
      host,
      tuning,
      h(
        'p.live-foot',
        model.ground
          ? 'The ground sits at the town’s level (0.02), so it hides the base exactly as the game will.'
          : 'Not a model the town’s ground cuts into (a ground piece or one that rides on it): the floor sits just under it and nothing is hidden.',
        ' The camera stays above the horizon because faces no game camera can see are removed.',
      ),
      h('p.live-foot', LIGHTING_NOTE),
    ),
  );

  import('./viewer.js')
    .then(({ createViewer }) => {
      if (!alive) return;
      viewer = createViewer(host, model, { onState: syncTools, onTime: syncTime });
      syncTools(viewer.state);
      window.__sheet.viewer = viewer;
    })
    .catch((error) => {
      host.append(h('p.viewer-message', `The 3D viewer could not start: ${error.message}`));
    });
  fillCurrentNumbers(root, model, () => alive);

  return {
    title: model.title,
    model,
    onData(next) {
      data = next;
      renderPager();
    },
    onReview(changedId) {
      if (changedId && changedId !== id) return;
      renderVerdicts();
      if (document.activeElement !== note && note.value !== noteOf(id)) {
        note.value = noteOf(id);
        lastSavedNote = note.value;
      }
    },
    onKey(event) {
      if (lightboxOpen()) return;
      if (event.key === 'Escape' && event.target === note) return void note.blur();
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const { prev, next } = neighbours();
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === 'ArrowLeft' && prev) ctx.navigate(`#/model/${encodeURIComponent(prev.id)}`);
      else if (key === 'ArrowRight' && next) ctx.navigate(`#/model/${encodeURIComponent(next.id)}`);
      else if (key === 'a') choose('approved');
      else if (key === 'c') choose('changes');
      else if (key === 'x') choose('rejected');
      else if (key === 'n') note.focus();
      else return;
      event.preventDefault();
    },
    destroy() {
      alive = false;
      clearTimeout(noteTimer);
      if (note.value !== lastSavedNote) setNote(id, note.value).catch(() => {});
      viewer?.destroy();
      if (window.__sheet.viewer === viewer) window.__sheet.viewer = null;
    },
  };
}
