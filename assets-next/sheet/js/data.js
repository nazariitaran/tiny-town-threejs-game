// The manifest, read fresh, plus everything derived from it (coverage, totals, category of a current model).
export const ROOT = '/assets-next/';
const MANIFEST_URL = `${ROOT}out/manifest.json`;

export const CATEGORY_TITLES = {
  homes: 'Homes',
  shops: 'Shops',
  civic: 'Civic',
  roads: 'Roads',
  street: 'Street furniture',
  vehicles: 'Vehicles',
  trees: 'Trees',
  plants: 'Plants',
  pond: 'Pond',
  garden: 'Garden',
  robots: 'Robots',
  other: 'Other',
};

const DEFAULT_CATEGORIES = ['homes', 'shops', 'civic', 'roads', 'street', 'vehicles', 'trees', 'plants', 'pond', 'garden'];

/** Where a current model belongs on the sheet; the game's catalog has no such field. */
export function categoryOfCurrent(current) {
  const id = current.id || '';
  const url = current.url || '';
  if (/^(road|roundabout|pavement|parking)/.test(id)) return 'roads';
  if (/^(traffic-light|lamppost|bus-stop|postbox|mailbox)/.test(id)) return 'street';
  if (url.includes('/cars/') || /^(car|van|truck|bus|taxi|police|ambulance|fire)/.test(id)) return 'vehicles';
  if (url.includes('/suburban/building-type')) return 'homes';
  if (/^(corner-shop|donut-shop|supermarket|cinema|burger)/.test(id)) return 'shops';
  if (/^(church|stadium|swimming-pool|fountain|tiered-fountain)/.test(id)) return 'civic';
  if (/^(oak|pine|birch)/.test(id)) return 'trees';
  if (url.includes('/pond/') || /^(pond|lily|reeds|cattails|duck|bird-house)/.test(id)) return 'pond';
  if (/^(tulips|bush|grass-tuft|meadow|decor-rocks)/.test(id)) return 'plants';
  if (/^(planter|bench|long-bench|garden|swing|slide|barbecue|hedge|fence|walkway)/.test(id)) return 'garden';
  return 'other';
}

async function fetchText(url) {
  const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

/** The manifest is rewritten while modellers publish, so a half-written read is retried. */
async function fetchManifestText() {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const text = await fetchText(MANIFEST_URL);
      JSON.parse(text);
      return text;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw lastError;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function cleanModel(raw) {
  const current = Array.isArray(raw.current) ? raw.current.filter((c) => c && c.id) : [];
  return {
    ...raw,
    id: String(raw.id),
    title: raw.title || raw.id,
    category: raw.category || 'other',
    notes: raw.notes || '',
    footprint: Array.isArray(raw.footprint) && raw.footprint.length === 2 ? raw.footprint.map(Number) : null,
    fits: typeof raw.fits === 'boolean' ? raw.fits : null,
    ground: raw.ground !== false,
    size: Array.isArray(raw.size) && raw.size.length === 3 ? raw.size.map(Number) : null,
    /** Material names, one draw call each; empty when the manifest does not say. */
    materials: (Array.isArray(raw.materials) ? raw.materials : Array.isArray(raw.stats?.materials) ? raw.stats.materials : []).map(String),
    triangles: num(raw.triangles),
    vertices: num(raw.vertices),
    bytes: num(raw.bytes),
    joints: num(raw.joints),
    drawCalls: num(raw.drawCalls),
    /** Animation clips of a jointed model: { name, duration, loop, travel?, apex?, events? }. */
    clips: Array.isArray(raw.clips) ? raw.clips : [],
    /** The module that poses a jointed model live, from assets-next/. */
    drive: typeof raw.drive === 'string' ? raw.drive : null,
    renders: raw.renders && typeof raw.renders === 'object' ? raw.renders : {},
    replaces: Array.isArray(raw.replaces) ? raw.replaces : [],
    current,
    /** The current models that exist, i.e. can be loaded and compared. */
    currentLive: current.filter((c) => !c.missing && c.url),
  };
}

function derive(json, lineups) {
  const models = (Array.isArray(json.models) ? json.models : []).filter((m) => m && m.id).map(cleanModel);
  const currentModels = json.currentModels && typeof json.currentModels === 'object' ? json.currentModels : {};
  const categories = [...(Array.isArray(json.categories) && json.categories.length ? json.categories : DEFAULT_CATEGORIES)];
  for (const m of models) if (!categories.includes(m.category)) categories.push(m.category);

  const covered = new Set();
  for (const m of models) for (const id of m.replaces) if (currentModels[id]) covered.add(id);
  const uncovered = Object.values(currentModels).filter((c) => !covered.has(c.id));
  const uncoveredBy = {};
  for (const c of uncovered) (uncoveredBy[categoryOfCurrent(c)] ||= []).push(c);
  for (const key of Object.keys(uncoveredBy)) if (!categories.includes(key)) categories.push(key);

  const lineupBy = {};
  for (const shot of lineups) {
    const lower = shot.name.toLowerCase();
    const category =
      categories.find((c) => lower.startsWith(c)) || categories.find((c) => lower.startsWith(c.replace(/s$/, ''))) || 'other';
    (lineupBy[category] ||= []).push(shot);
  }
  if (lineupBy.other && !categories.includes('other')) categories.push('other');

  let trisCurrent = 0;
  for (const id of covered) trisCurrent += currentModels[id].triangles || 0;
  const totalCurrent = Object.keys(currentModels).length;

  return {
    models,
    byId: new Map(models.map((m) => [m.id, m])),
    categories,
    currentModels,
    covered,
    uncoveredBy,
    lineupBy,
    totals: {
      rebuilt: models.length,
      covered: covered.size,
      current: totalCurrent,
      trisNew: models.reduce((sum, m) => sum + (m.triangles || 0), 0),
      trisCurrent,
      bytesNew: models.reduce((sum, m) => sum + (m.bytes || 0), 0),
      materials: new Set(models.flatMap((m) => m.materials)).size,
      drawCalls: models.reduce((sum, m) => sum + (m.drawCalls ?? m.materials.length), 0),
      drawCallsMax: models.reduce((max, m) => Math.max(max, m.drawCalls ?? m.materials.length), 0),
    },
  };
}

let lastText = '';

/** Reads the manifest and the family photos. `changed` is false when nothing differs from the last read. */
export async function loadData() {
  const [text, lineupText] = await Promise.all([fetchManifestText(), fetchText('/api/lineups').catch(() => '[]')]);
  const signature = `${text}\n${lineupText}`;
  const changed = signature !== lastText;
  lastText = signature;
  let lineups = [];
  try {
    lineups = JSON.parse(lineupText);
  } catch {
    lineups = [];
  }
  return { data: derive(JSON.parse(text), Array.isArray(lineups) ? lineups : []), changed };
}

/** A manifest path (relative to assets-next/) as a URL; `stamp` defeats the browser's memory cache after a republish. */
export const assetPath = (rel, stamp) => (rel ? `${ROOT}${rel}${stamp ? `?v=${stamp}` : ''}` : '');

export const categoryTitle = (id) => CATEGORY_TITLES[id] || id.charAt(0).toUpperCase() + id.slice(1);

/** The triangle count the new model is compared against: the first current model it replaces. */
export function currentTriangles(model) {
  const first = model.currentLive[0];
  return first && Number.isFinite(first.triangles) ? first.triangles : null;
}

export function footprintText(model) {
  return model.footprint ? `${model.footprint[0]} × ${model.footprint[1]} cells` : 'no lot';
}
