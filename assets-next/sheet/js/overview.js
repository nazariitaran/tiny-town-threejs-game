// Every rebuilt model by category, with coverage of the current game's models.
import { h, icon, fmtInt, fmtRatio, isTyping } from './dom.js';
import { assetPath, categoryTitle, currentTriangles, footprintText } from './data.js';
import { counts, noteOf, statusMark, statusOf, STATUSES } from './review.js';
import { openLightbox } from './lightbox.js';

const STORE = 'tt-sheet-filters';
const filters = { category: 'all', status: 'all', query: '' };
try {
  Object.assign(filters, JSON.parse(sessionStorage.getItem(STORE) || '{}'));
} catch {
  /* keep the defaults */
}
let savedScroll = 0;

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'undecided', label: 'Undecided' },
  ...STATUSES.map((s) => ({ id: s.id, label: s.label })),
];

function tile(model) {
  const hero = assetPath(model.renders.hero, model.bytes);
  const was = currentTriangles(model);
  const picture = h('span.tile-picture');
  const blank = () => picture.replaceChildren(h('span.tile-blank', 'No render yet'));
  if (hero) picture.append(h('img', { src: hero, alt: '', loading: 'lazy', decoding: 'async', width: 900, height: 900, onerror: blank }));
  else blank();
  return h(
    'li.tile',
    { dataset: { id: model.id } },
    h(
      'a.tile-link',
      { href: `#/model/${encodeURIComponent(model.id)}` },
      picture,
      h('span.tile-head', h('span.tile-title', model.title), statusMark(model.id, { quiet: true })),
      h(
        'span.tile-meta',
        h('span', `${fmtInt(model.triangles)} tris`),
        model.materials.length ? h('span', { title: 'One draw call per material' }, `${model.materials.length} ${model.materials.length === 1 ? 'material' : 'materials'}`) : null,
        was != null ? h('span', `was ${fmtInt(was)}`) : h('span', 'no current model'),
        h('span', footprintText(model)),
        model.fits === false ? h('span.warn', 'outside its lot') : null,
      ),
    ),
  );
}

function matches(model) {
  if (filters.category !== 'all' && model.category !== filters.category) return false;
  if (filters.status !== 'all' && (statusOf(model.id) || 'undecided') !== filters.status) return false;
  const q = filters.query.trim().toLowerCase();
  if (!q) return true;
  return [model.id, model.title, model.notes, model.category, ...model.replaces, ...model.materials, noteOf(model.id)].join(' ').toLowerCase().includes(q);
}

export function mountOverview(root, ctx) {
  let data = ctx.data;

  const summary = h('dl.summary');
  const filterBar = h('div.filters');
  const sections = h('div.sections');
  const search = h('input.search-input', {
    type: 'search',
    placeholder: 'Search models',
    'aria-label': 'Search models',
    value: filters.query,
    oninput: () => {
      filters.query = search.value;
      persist();
      renderSections();
    },
  });

  root.append(
    h(
      'section.intro',
      h('h1', 'Model sheet'),
      h(
        'p.lede',
        'The realistic pass: every model rebuilt for Tiny Town at true scale with textured materials, next to the one it replaces. Open a model to turn it around in the game’s light, then approve it or send it back with a note.',
      ),
      summary,
    ),
    filterBar,
    sections,
  );

  function persist() {
    sessionStorage.setItem(STORE, JSON.stringify(filters));
  }

  function renderSummary() {
    const t = data.totals;
    const c = counts(data.models);
    const item = (label, ...value) => h('div.summary-item', h('dt', label), h('dd', value));
    summary.replaceChildren(
      item('Rebuilt', h('strong', fmtInt(t.rebuilt)), ` ${t.rebuilt === 1 ? 'model' : 'models'}`),
      item('Current models covered', h('strong', fmtInt(t.covered)), ` of ${fmtInt(t.current)}`),
      item(
        'Triangles',
        h('strong', fmtInt(t.trisNew)),
        t.trisCurrent ? ` against ${fmtInt(t.trisCurrent)} today (${fmtRatio(t.trisNew, t.trisCurrent)})` : ' in the rebuilt set',
      ),
      item(
        'Draw calls',
        h('strong', t.rebuilt ? (t.drawCalls / t.rebuilt).toFixed(1) : '–'),
        ` a model, ${fmtInt(t.drawCallsMax)} at most · `,
        h('a.link', { href: '#/materials' }, `${fmtInt(t.materials)} ${t.materials === 1 ? 'material' : 'materials'}`),
      ),
      item(
        'Review',
        h(
          'span.summary-review',
          h('span', { dataset: { status: 'approved' } }, h('strong', c.approved), ' approved'),
          h('span', { dataset: { status: 'changes' } }, h('strong', c.changes), ' need changes'),
          h('span', { dataset: { status: 'rejected' } }, h('strong', c.rejected), ' rejected'),
          h('span', { dataset: { status: 'undecided' } }, h('strong', c.undecided), ' undecided'),
        ),
      ),
    );
  }

  function chip(group, option, count) {
    const pressed = filters[group] === option.id;
    return h(
      'button.chip',
      {
        type: 'button',
        'aria-pressed': String(pressed),
        onclick: () => {
          filters[group] = option.id;
          persist();
          renderFilters();
          renderSections();
        },
      },
      option.label,
      count != null ? h('span.chip-count', count) : null,
    );
  }

  function renderFilters() {
    const per = {};
    for (const m of data.models) per[m.category] = (per[m.category] || 0) + 1;
    const categories = [{ id: 'all', label: 'All' }, ...data.categories.filter((c) => per[c] || data.uncoveredBy[c]).map((c) => ({ id: c, label: categoryTitle(c) }))];
    if (!categories.some((c) => c.id === filters.category)) filters.category = 'all';
    const c = counts(data.models);
    filterBar.replaceChildren(
      h('div.chips', { role: 'group', 'aria-label': 'Category' }, categories.map((o) => chip('category', o, o.id === 'all' ? null : per[o.id] || 0))),
      h(
        'div.filters-right',
        h('div.chips.chips-quiet', { role: 'group', 'aria-label': 'Review status' }, STATUS_FILTERS.map((o) => chip('status', o, o.id === 'all' ? null : c[o.id]))),
        h('label.search', icon('search'), search),
      ),
    );
  }

  function renderSections() {
    const out = [];
    const q = filters.query.trim().toLowerCase();
    let shown = 0;
    for (const category of data.categories) {
      if (filters.category !== 'all' && filters.category !== category) continue;
      const models = data.models.filter((m) => m.category === category && matches(m));
      const rebuiltHere = data.models.filter((m) => m.category === category).length;
      const pendingAll = data.uncoveredBy[category] || [];
      const pending = filters.status === 'all' ? pendingAll.filter((c) => !q || c.id.includes(q)) : [];
      const lineups = !q && filters.status === 'all' ? data.lineupBy[category] || [] : [];
      if (!models.length && !pending.length && !lineups.length) continue;
      shown += models.length;
      const shots = lineups.map((shot) => ({ src: assetPath(shot.path, Math.round(shot.modified)), caption: `Family photo: ${shot.name}` }));
      out.push(
        h(
          'section.category',
          { dataset: { category } },
          h(
            'header.category-head',
            h('h2', categoryTitle(category)),
            h('p.category-count', `${rebuiltHere} rebuilt${pendingAll.length ? `, ${pendingAll.length} of today’s models still to go` : ''}`),
          ),
          shots.length
            ? h(
                'div.lineups',
                { dataset: { count: String(Math.min(shots.length, 3)) } },
                shots.map((shot, i) =>
                  h(
                    'button.lineup',
                    { type: 'button', onclick: () => openLightbox(shots, i), 'aria-label': `${shot.caption}, enlarge` },
                    h('img', { src: shot.src, alt: '', loading: 'lazy', onerror: (event) => event.target.closest('.lineup').remove() }),
                    h('span.lineup-caption', shot.caption),
                  ),
                ),
              )
            : null,
          models.length ? h('ul.tiles', models.map(tile)) : null,
          pending.length
            ? h(
                'div.pending',
                h('h3', 'Not rebuilt yet'),
                h('ul.pending-list', pending.map((c) => h('li', h('span.pending-id', c.id), h('span.pending-tris', `${fmtInt(c.triangles)} tris`)))),
              )
            : null,
        ),
      );
    }
    if (!out.length) {
      const nothing = data.models.length
        ? h('p.empty', 'No model matches these filters. ', h('button.link', { type: 'button', onclick: clearFilters }, 'Clear the filters'))
        : h('p.empty', 'No model has been published yet. This page re-reads the manifest every few seconds while it is open.');
      out.push(nothing);
    }
    sections.replaceChildren(...out);
    sections.dataset.shown = String(shown);
  }

  function clearFilters() {
    Object.assign(filters, { category: 'all', status: 'all', query: '' });
    search.value = '';
    persist();
    renderFilters();
    renderSections();
  }

  function render() {
    renderSummary();
    renderFilters();
    renderSections();
  }

  render();
  requestAnimationFrame(() => window.scrollTo(0, savedScroll));

  return {
    title: 'Model sheet',
    onData(next) {
      data = next;
      render();
    },
    onReview() {
      renderSummary();
      renderFilters();
      renderSections();
    },
    onKey(event) {
      if (event.key === '/' && !isTyping(event.target)) {
        event.preventDefault();
        search.focus();
        search.select();
      } else if (event.key === 'Escape' && event.target === search && search.value) {
        search.value = '';
        filters.query = '';
        persist();
        renderSections();
      }
    },
    destroy() {
      savedScroll = window.scrollY;
    },
  };
}
