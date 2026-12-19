// ASHLINE save: credits, fitted refits, leg stars, completed sorties, feats
// and the flying statistics the feat wall reads. Kept in localStorage; a
// fresh pilot starts with a small float of credits and a clean logbook.

const SAVE_KEY = 'ashline-save-v1';

export function defaultSave() {
  return {
    credits: 600,
    owned: [],
    stars: {},          // "sortieId-legIndex" -> 0..3
    completed: [],      // sortie ids with both legs landed
    legsDone: [],       // "sortieId-legIndex" landed at least once
    feats: [],
    stats: {
      legsFlown: 0, ringsTotal: 0, sLandings: 0, nightLandings: 0,
      ashEscapes: 0, fumesLandings: 0, crosswindLandings: 0,
      butterLandings: 0, centrelineLandings: 0, cleanWingLandings: 0,
      phoenixLegs: 0, earlyFinishes: 0,
    },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    const base = defaultSave();
    return {
      ...base, ...parsed,
      stats: { ...base.stats, ...(parsed.stats || {}) },
      stars: parsed.stars || {},
      owned: parsed.owned || [],
      completed: parsed.completed || [],
      legsDone: parsed.legsDone || [],
      feats: parsed.feats || [],
    };
  } catch {
    return defaultSave();
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or a full store: the flight still counts, it just
    // does not persist. Never let saving break the game.
  }
}

export function totalStars(save) {
  return Object.values(save.stars).reduce((sum, n) => sum + n, 0);
}
