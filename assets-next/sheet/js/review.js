// Review state: one entry per model id, kept in assets-next/review.json by the server.
import { h } from './dom.js';

export const STATUSES = [
  { id: 'approved', label: 'Approved', verb: 'Approve', key: 'A', icon: 'check' },
  { id: 'changes', label: 'Needs changes', verb: 'Needs changes', key: 'C', icon: 'pencil' },
  { id: 'rejected', label: 'Rejected', verb: 'Reject', key: 'X', icon: 'cross' },
];
const BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));

let review = {};
let online = true;
const listeners = new Set();

const emit = (id) => listeners.forEach((fn) => fn(id));

export function onReviewChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function loadReview() {
  try {
    const res = await fetch('/api/review', { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    review = await res.json();
    online = true;
  } catch {
    online = false;
  }
  emit(null);
  return review;
}

export const reviewOnline = () => online;
export const statusOf = (id) => review[id]?.status || null;
export const noteOf = (id) => review[id]?.note || '';
export const updatedOf = (id) => review[id]?.updated || null;
export const statusLabel = (status) => BY_ID[status]?.label || 'Undecided';

async function put(patch) {
  const res = await fetch('/api/review', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.error || `The review was not saved (${res.status}).`);
  }
  review = await res.json();
  online = true;
}

/** Sets or clears (null) a model's status. Optimistic: the page updates first, then the server confirms. */
export async function setStatus(id, status) {
  const before = review[id];
  review = { ...review, [id]: { ...(before || {}), status: status || undefined } };
  emit(id);
  try {
    await put({ id, status: status || null });
  } catch (error) {
    review = { ...review, [id]: before };
    online = false;
    emit(id);
    throw error;
  }
  emit(id);
}

export async function setNote(id, note) {
  review = { ...review, [id]: { ...(review[id] || {}), note } };
  try {
    await put({ id, note });
  } catch (error) {
    online = false;
    throw error;
  }
  emit(id);
}

export function counts(models) {
  const out = { approved: 0, changes: 0, rejected: 0, undecided: 0 };
  for (const m of models) out[statusOf(m.id) || 'undecided'] += 1;
  return out;
}

/** The status mark shown wherever a model appears. `quiet` drops the label of an undecided model. */
export function statusMark(id, { quiet = false } = {}) {
  const status = statusOf(id);
  const label = statusLabel(status);
  const el = h('span.status', { dataset: { status: status || 'undecided' }, title: label });
  el.append(h('span.status-dot', { 'aria-hidden': 'true' }));
  if (status || !quiet) el.append(h('span.status-label', label));
  else el.append(h('span.visually-hidden', label));
  return el;
}

/** The review as text for the modellers: models grouped by verdict, each with its note. */
export function exportMarkdown(data) {
  const c = counts(data.models);
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const lines = [
    `# Tiny Town model review, realistic pass (${stamp} UTC)`,
    '',
    `${data.models.length} rebuilt models: ${c.approved} approved, ${c.changes} need changes, ${c.rejected} rejected, ${c.undecided} undecided.`,
    `They cover ${data.totals.covered} of the game's ${data.totals.current} current models.`,
  ];
  const groups = [
    ['changes', 'Needs changes'],
    ['rejected', 'Rejected'],
    ['approved', 'Approved'],
    [null, 'Undecided'],
  ];
  for (const [status, title] of groups) {
    const list = data.models.filter((m) => statusOf(m.id) === status);
    if (!list.length) continue;
    lines.push('', `## ${title} (${list.length})`, '');
    for (const m of list) {
      const note = noteOf(m.id).trim().replace(/\s*\n\s*/g, ' / ');
      lines.push(`- ${m.id} [${m.category}] (${m.source || 'no source'})${note ? `: ${note}` : ''}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function exportJson(data) {
  const out = {};
  for (const m of data.models) {
    out[m.id] = { status: statusOf(m.id) || 'undecided', note: noteOf(m.id), category: m.category, source: m.source || null, updated: updatedOf(m.id) };
  }
  return `${JSON.stringify(out, null, 1)}\n`;
}

export function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
