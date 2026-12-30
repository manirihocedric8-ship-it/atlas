import type { Product } from '../types/index.ts';

const LAST_SEED_STORAGE_KEY = 'wamamaye_last_mix_seed';
const LAST_TOP_IDS_STORAGE_KEY = 'wamamaye_last_top_product_ids';
export const AUTO_RESHUFFLE_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Deterministic PRNG (Mulberry32) so a given shuffle seed produces a stable
 * permutation during a single browsing view (no flicker on re-renders),
 * while changing the seed immediately produces a fresh random order.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fisherYatesShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function readRandomUint32(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] || Date.now();
  }
  return Math.floor(Math.random() * 0xffffffff) ^ Date.now();
}

/**
 * Generates a fresh seed guaranteed to differ from the previous visit's seed
 * (saved in sessionStorage as a lightweight UI preference).
 */
export function createFreshShuffleSeed(previousSeed?: number): number {
  let lastStored = previousSeed;
  if (typeof window !== 'undefined' && lastStored === undefined) {
    try {
      const raw = window.sessionStorage.getItem(LAST_SEED_STORAGE_KEY);
      if (raw) lastStored = Number(raw);
    } catch {
      // Ignore storage access restrictions
    }
  }

  let next = readRandomUint32();
  for (let attempt = 0; attempt < 5 && (next === 0 || next === lastStored); attempt += 1) {
    next = (readRandomUint32() + attempt + 1) >>> 0;
  }

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(LAST_SEED_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage access restrictions
    }
  }
  return next;
}

export function readPreviousTopProductIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(LAST_TOP_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberTopProductIds(products: Product[], count = 6): void {
  if (typeof window === 'undefined' || products.length === 0) return;
  try {
    const ids = products.slice(0, count).map((p) => p.id);
    window.sessionStorage.setItem(LAST_TOP_IDS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage access restrictions
  }
}

/**
 * Mixes products across all available categories using a seeded round-robin shuffle:
 * - Groups products by category key (top-level category on homepage, subcategory when filtered).
 * - Randomly shuffles products inside each category so no newest/price/featured bias occurs.
 * - Randomly shuffles the category rotation each round so every category gets fair visibility.
 * - Prevents identical categories from clustering adjacent to each other when alternatives exist.
 * - Guarantees every product appears once with zero duplication or data mutation.
 * - Optionally avoids placing products from `avoidLeadingIds` at the very front so refreshes feel fresh.
 */
export function mixProductsAcrossCategories(
  products: Product[],
  seed: number,
  getGroupKey: (product: Product) => string,
  avoidLeadingIds?: string[]
): Product[] {
  if (products.length <= 1) return [...products];

  const rng = createSeededRng(seed);
  const buckets = new Map<string, Product[]>();

  for (const product of products) {
    const rawKey = getGroupKey(product) || 'uncategorized';
    const list = buckets.get(rawKey);
    if (list) {
      list.push(product);
    } else {
      buckets.set(rawKey, [product]);
    }
  }

  const avoidSet = new Set(avoidLeadingIds || []);
  const shuffledBuckets = new Map<string, Product[]>();

  for (const [key, list] of buckets.entries()) {
    const mixed = fisherYatesShuffle(list, rng);
    // Push items that led the previous session further back in their bucket if alternatives exist
    if (avoidSet.size > 0 && mixed.length > 1) {
      const freshItems: Product[] = [];
      const recentLeadItems: Product[] = [];
      for (const item of mixed) {
        if (avoidSet.has(item.id)) {
          recentLeadItems.push(item);
        } else {
          freshItems.push(item);
        }
      }
      shuffledBuckets.set(key, freshItems.length > 0 ? [...freshItems, ...recentLeadItems] : mixed);
    } else {
      shuffledBuckets.set(key, mixed);
    }
  }

  const bucketKeys = Array.from(shuffledBuckets.keys());
  const result: Product[] = [];
  let lastGroupKey: string | null = null;

  while (true) {
    const activeKeys = bucketKeys.filter((k) => {
      const arr = shuffledBuckets.get(k);
      return arr && arr.length > 0;
    });
    if (activeKeys.length === 0) break;

    const roundOrder = fisherYatesShuffle(activeKeys, rng);

    // Avoid starting the new round with the same category that ended the previous round
    if (roundOrder.length > 1 && lastGroupKey && roundOrder[0] === lastGroupKey) {
      const swapIdx = 1 + Math.floor(rng() * (roundOrder.length - 1));
      [roundOrder[0], roundOrder[swapIdx]] = [roundOrder[swapIdx], roundOrder[0]];
    }

    for (const key of roundOrder) {
      const bucket = shuffledBuckets.get(key);
      if (bucket && bucket.length > 0) {
        const nextProduct = bucket.shift()!;
        result.push(nextProduct);
        lastGroupKey = key;
      }
    }
  }

  return result;
}
