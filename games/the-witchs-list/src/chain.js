// The chain of clues: what the thief has found, what is open, and what the witch whispers when they do not get on. Rules only, no
// picture and no words: see words.js.
export const WANTED = ['diary', 'comb', 'doll', 'ring']; // the witch's list
const ORDER = ['library-key', 'diary', 'comb', 'attic-key', 'doll', 'ring', 'main-key', 'exit'];
const SEWN_IN = { doll: 'cellar-key' };
export const IDS = [...ORDER.filter((id) => id !== 'exit'), ...Object.values(SEWN_IN)]; // all that one can have
const OPENS = 0.9; // seconds that a case needs
const WIDE_ENOUGH = 0.6; // share of it, from which on one can reach into it
const PATIENCE = 120; // seconds without a step forward until she whispers

/**
 * Returns { has (Set of ids), opened (ids of the open cases), next (the id of what comes now), wanted (how many of the four are found), hasKey(lock), openShare(case, 0 to 1),
 * canUse(find), use(find), lose(id), step(dt, isLit), renew(has, opened): for a new night, or with what they had }; find: see finds.js.
 * use returns what happened: ['opened', id], ['found', id], ['locked', 'main'], ['refused', wanted] or ['out'].
 * step returns the id that she whispers about, or ''. She speaks out of the flame: no flame, no whisper.
 */
export function createChain() {
  const has = new Set();
  const cases = new Map(); // of those that were opened: their share
  let idle = 0;

  const chain = {
    has,
    get opened() { return [...cases.keys()]; },
    get next() { return ORDER.find((id) => !has.has(id)); },
    get wanted() { return WANTED.filter((id) => has.has(id)).length; },
    hasKey: (lock) => has.has(`${lock}-key`),
    openShare: (id) => cases.get(id) ?? 0,
    canUse,
    use,
    lose: (id) => has.delete(id), // it lies where it was; returns whether they had it
    step,
    renew,
  };

  function canUse({ id, kind, within }) {
    if (kind === 'case') return !cases.has(id);
    return !has.has(id) && (!within || chain.openShare(within) > WIDE_ENOUGH);
  }

  function use({ id, kind }) {
    if (kind === 'exit') {
      if (!chain.hasKey('main')) return ['locked', 'main'];
      return chain.wanted < WANTED.length ? ['refused', chain.wanted] : ['out'];
    }
    idle = 0;
    if (kind === 'case') {
      cases.set(id, 0);
      return ['opened', id];
    }
    has.add(id);
    if (SEWN_IN[id]) has.add(SEWN_IN[id]);
    return ['found', id];
  }

  function step(dt, isLit) {
    for (const [id, share] of cases) cases.set(id, Math.min(1, share + dt / OPENS));
    idle += dt;
    if (idle < PATIENCE || !isLit) return '';
    idle = 0;
    return chain.next;
  }

  function renew(ids = [], opened = []) {
    has.clear();
    cases.clear();
    for (const id of ids) has.add(id);
    for (const id of opened) cases.set(id, 1);
    idle = 0;
  }

  return chain;
}
