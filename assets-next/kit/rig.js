// Hands a jointed model to kit/pack-rig.mjs: its finished faces (each tagged with the joint that carries it) and its
// clips sampled to joint poses, as out/raw/<id>.rig.json.
import { uvOf } from './build.js';

const round = (v, k = 1e5) => Math.round(v * k) / k;

/**
 * rig: { bones: [[name, parent, [x, y, z], turn about x]], clips: [{ name, duration, fps, pose(t) }], unit (rig units →
 * mesh units), pitch (of a belt's links), linkShift }. A face with `link` belongs to a running belt: it also gets its place half a link and a whole link on.
 */
export function writeRig(id, rig, scale, faces, colour) {
  const { bones, clips, unit, pitch, linkShift } = rig;
  const shifts = new Map();
  const shiftOf = (link, by) => {
    const key = `${link}|${by}`;
    if (!shifts.has(key)) shifts.set(key, linkShift(link, by));
    return shifts.get(key);
  };
  const out = faces.map((f) => ({
    bone: f.bone,
    mat: f.material || f.mat,
    p: f.p.map((q) => q.map((v) => round(v))),
    n: f.p.map((_, k) => (f.n ? f.n[k] : f.fn).map((v) => round(v, 1e4))),
    uv: f.p.map((_, k) => (f.uv ? f.uv[k] : uvOf(f.sw, f.t[k])).map((v) => round(v))),
    c: f.p.map((_, k) => colour(f, k).map((v) => round(v, 1e4))),
    morph: f.link === undefined ? undefined : [0.5, 1].map((by) => {
      const s = shiftOf(f.link, by);
      return { p: f.p.map((q) => s.point(q.map((v) => v / unit)).map((v) => round(v * unit))), n: f.p.map((_, k) => s.dir(f.n ? f.n[k] : f.fn).map((v) => round(v, 1e4))) };
    }),
  }));
  const sampled = clips.map(({ pose, ...clip }) => {
    const count = Math.round(clip.duration * clip.fps);
    return { ...clip, frames: Array.from({ length: count + 1 }, (_, i) => pose((i / count) * clip.duration)) };
  });
  fs.write(`out/raw/${id}.rig.json`, JSON.stringify({ id, scale, unit, pitch, bones, clips: sampled, faces: out }));
}
