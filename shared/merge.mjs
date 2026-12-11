// Three-way merge of the website content (content/site.json), used by the
// API when publishing and by the portal when someone else publishes while a
// person has unpublished edits. Served to the browser as /shared/merge.mjs.
//
//   base   the version someone started editing from
//   mine   their edited version
//   theirs what is published now
//
// A change made on one side only is kept. Lists of things with an id (dishes,
// branches, posts…) are merged item by item, so two people editing different
// dishes, or one adding a post while another edits a dish, both keep their
// work. The same field changed in two different ways is a conflict: it's
// listed in `conflicts` and resolved with `prefer` ('mine' or 'theirs').

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const idOf = (v) => (isObj(v) ? v.id ?? v.key ?? v.slug : undefined);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keyed = (a) => Array.isArray(a) && a.every((x) => idOf(x) !== undefined) && new Set(a.map(idOf)).size === a.length;

export function merge3(base, mine, theirs, prefer = 'mine') {
  const conflicts = [];
  const go = (b, m, t, path) => {
    if (same(m, t)) return m;
    if (same(b, m)) return t;
    if (same(b, t)) return m;
    if (isObj(m) && isObj(t)) {
      const bb = isObj(b) ? b : {}, out = {};
      for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
        const v = go(bb[k], m[k], t[k], [...path, k]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (keyed(m) && keyed(t) && (b === undefined || keyed(b))) {
      const map = (a) => new Map((a || []).map((x) => [String(idOf(x)), x]));
      const bm = map(b), mm = map(m), tm = map(t);
      const ids = (a) => (a || []).map((x) => String(idOf(x)));
      // keep their order unless only I reordered; then add what's new on either side
      const order = same(ids(b), ids(t)) ? ids(m) : ids(t);
      for (const id of [...ids(m), ...ids(t)]) if (!order.includes(id)) order.push(id);
      const out = [];
      for (const id of order) {
        const v = go(bm.get(id), mm.get(id), tm.get(id), [...path, id]);
        if (v !== undefined) out.push(v);
      }
      return out;
    }
    conflicts.push(path);
    return prefer === 'theirs' ? t : m;
  };
  const value = go(base, mine, theirs, []);
  return { value, conflicts };
}
