// Boot, routing (#/, #/model/<id>, #/materials[/<name>], #/town, #/ground[/<option>[/<view>]], #/probe), the header and the review export.
import { h, icon, toast } from './dom.js';
import { loadData } from './data.js';
import { counts, download, exportJson, exportMarkdown, loadReview, onReviewChange, reviewOnline } from './review.js';
import { mountOverview } from './overview.js';
import { mountModel } from './model.js';

const top = document.getElementById('top');
const viewRoot = document.getElementById('view');
const REFRESH_MS = 15000;
const FIRST_PASS_URL = 'http://127.0.0.1:5191/';

window.__sheet = { viewer: null, town: null, data: null };

const ctx = {
  data: null,
  navigate(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  },
};
let view = null;
let route = null;

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'model' && parts[1]) return { name: 'model', id: parts[1] };
  if (parts[0] === 'materials') return { name: 'materials', focus: parts[1] || null };
  if (parts[0] === 'town') return { name: 'town' };
  if (parts[0] === 'ground') return { name: 'ground', option: parts[1], view: parts[2] };
  if (parts[0] === 'probe') return { name: 'probe' };
  return { name: 'overview' };
}

// --- header

const progress = h('span.top-progress');
const nav = h('nav.top-nav', { 'aria-label': 'Views' });
const NAV = [
  ['overview', '#/', 'Models'],
  ['materials', '#/materials', 'Materials'],
  ['town', '#/town', 'Town preview'],
  ['ground', '#/ground', 'Neutral ground'],
  ['probe', '#/probe', 'Performance'],
];

function renderHeader() {
  nav.replaceChildren(
    ...NAV.map(([name, href, label]) => h('a', { href, 'aria-current': route?.name === name || (name === 'overview' && route?.name === 'model') ? 'page' : null }, label)),
  );
  if (!ctx.data) return;
  const c = counts(ctx.data.models);
  const decided = ctx.data.models.length - c.undecided;
  progress.textContent = reviewOnline() ? `${decided} of ${ctx.data.models.length} reviewed` : 'Review not saved: server unreachable';
  progress.dataset.offline = String(!reviewOnline());
}

function openExport() {
  const text = exportMarkdown(ctx.data);
  const area = h('textarea.export-text', { readOnly: true, rows: 16, 'aria-label': 'Review summary', value: text });
  const dialog = h(
    'dialog.export',
    { 'aria-labelledby': 'export-title' },
    h('h2', { id: 'export-title' }, 'Review for the modellers'),
    h('p.export-lede', 'Each model with its verdict and note. The same state is kept in assets-next/review.json.'),
    area,
    h(
      'div.export-actions',
      h(
        'button.button.primary',
        {
          type: 'button',
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(text);
              toast('Review copied');
            } catch {
              area.select();
              toast('Select and copy the text: the clipboard is not available');
            }
          },
        },
        icon('copy'),
        'Copy',
      ),
      h('button.button', { type: 'button', onclick: () => download('tiny-town-review.md', text, 'text/markdown') }, icon('download'), 'Markdown'),
      h('button.button', { type: 'button', onclick: () => download('tiny-town-review.json', exportJson(ctx.data), 'application/json') }, icon('download'), 'JSON'),
      h('button.button.quiet', { type: 'button', onclick: () => dialog.close() }, 'Close'),
    ),
  );
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  area.scrollTop = 0;
  dialog.querySelector('.primary').focus();
}

top.append(
  h('a.brand', { href: '#/' }, h('span.brand-name', 'Tiny Town'), h('span.brand-sub', 'model sheet'), h('span.brand-pass', { title: 'The second pass: true scale, textured PBR materials' }, 'Realistic pass')),
  nav,
  h(
    'div.top-right',
    h('a.top-link', { href: FIRST_PASS_URL, title: 'The frozen first pass: flat palette models, on its own server' }, 'First pass (v1)'),
    progress,
    h('button.button', { type: 'button', onclick: openExport, id: 'export-button' }, icon('download'), 'Export review'),
  ),
);

// --- views

let renderToken = 0;
async function render() {
  const next = parseRoute();
  // Moving between materials keeps the page and its previews.
  if (next.name === 'materials' && route?.name === 'materials' && view?.focus) {
    route = next;
    view.focus(next.focus);
    return;
  }
  const token = ++renderToken;
  route = next;
  view?.destroy?.();
  view = null;
  viewRoot.replaceChildren();
  viewRoot.dataset.view = route.name;
  renderHeader();
  if (!ctx.data) return;
  try {
    const lazy =
      route.name === 'town' ? await import('./town.js') : route.name === 'ground' ? await import('./ground.js') : route.name === 'probe' ? await import('./probe.js') : route.name === 'materials' ? await import('./materials.js') : null;
    if (token !== renderToken) return;
    if (route.name === 'model') view = mountModel(viewRoot, ctx, route.id);
    else if (route.name === 'materials') view = lazy.mountMaterials(viewRoot, ctx, route.focus);
    else if (route.name === 'town') view = lazy.mountTown(viewRoot, ctx);
    else if (route.name === 'ground') view = lazy.mountGround(viewRoot, ctx, route);
    else if (route.name === 'probe') view = lazy.mountProbe(viewRoot, ctx);
    else view = mountOverview(viewRoot, ctx);
  } catch (error) {
    console.error(error);
    viewRoot.append(h('section.missing', h('h1', 'This view could not open'), h('p.lede', String(error?.message || error))));
  }
  document.title = `${view?.title || 'Model sheet'} · Tiny Town model sheet`;
  if (route.name !== 'overview') window.scrollTo(0, 0);
}

async function refresh({ quiet = true } = {}) {
  try {
    const { data, changed } = await loadData();
    if (!changed && ctx.data) return;
    const before = ctx.data;
    ctx.data = data;
    window.__sheet.data = data;
    if (!before) return;
    renderHeader();
    const added = data.models.length - before.models.length;
    if (route?.name === 'model') {
      const was = before.byId.get(route.id);
      const now = data.byId.get(route.id);
      if (JSON.stringify(was) !== JSON.stringify(now)) return void render();
    }
    if (view?.onData) view.onData(data);
    if (added > 0) toast(`${added} more ${added === 1 ? 'model' : 'models'} published`);
    else if (!view?.onData) toast('The manifest changed: reload to see it here');
  } catch (error) {
    if (!quiet || !ctx.data) throw error;
  }
}

onReviewChange((id) => {
  renderHeader();
  view?.onReview?.(id);
});

window.addEventListener('hashchange', render);
window.addEventListener('keydown', (event) => view?.onKey?.(event));
window.addEventListener('focus', () => refresh());
setInterval(() => {
  if (document.visibilityState === 'visible') refresh();
}, REFRESH_MS);

/** Automation: runs the stress test (opening the Performance view if needed) and resolves with its numbers. */
window.__probe = {
  async run(options = {}) {
    if (parseRoute().name !== 'probe') {
      location.hash = '#/probe';
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    for (let i = 0; i < 200 && !window.__sheet.probe; i++) await new Promise((resolve) => setTimeout(resolve, 50));
    if (!window.__sheet.probe) throw new Error('The Performance view did not open.');
    return window.__sheet.probe.run(options);
  },
};

(async () => {
  try {
    await Promise.all([refresh({ quiet: false }), loadReview()]);
  } catch (error) {
    viewRoot.append(
      h(
        'section.missing',
        h('h1', 'The manifest could not be read'),
        h('p.lede', `assets-next/out/manifest.json did not load (${error.message}). Run node assets-next/kit/pack.mjs, then reload.`),
      ),
    );
    return;
  }
  await render();
})();
