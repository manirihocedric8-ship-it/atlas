import { Category, Product } from '../types/index.ts';

export const MAX_MAIN_CATEGORIES = 6;

export interface SubCategoryNode {
  id: string;
  name: string;
  slug: string;
  description: string;
  count: number;
  parentId: string;
}

export interface MainCategoryNode {
  id: string;
  name: string;
  slug: string;
  description: string;
  directCount: number;
  totalCount: number;
  memberIds: string[];
  subcategories: SubCategoryNode[];
}

export interface CategoryTree {
  mainCategories: MainCategoryNode[];
  parentIdBySubId: Map<string, string>;
  memberIdsById: Map<string, string[]>;
  categoryById: Map<string, Category>;
}

const PREFERRED_MAIN_IDS = new Set([
  'cat-kitchen',
  'cat-commercial',
  'cat-home',
  'cat-electronics',
]);

const DELIMITER_REGEX = /\s*(?:>|\/|::|\||—|–|\s-\s)\s*/;

const KEYWORD_GROUPS: Array<{ mainHints: string[]; subHints: string[] }> = [
  {
    mainHints: ['kitchen', 'cook', 'food', 'appliance', 'bake', 'fridge'],
    subHints: [
      'blender', 'mixer', 'cooker', 'stove', 'oven', 'microwave', 'kettle',
      'coffee', 'espresso', 'toaster', 'pan', 'pot', 'utensil', 'dish',
      'fridge', 'refrigerator', 'freezer', 'kitchen', 'cook', 'grill', 'fryer',
      'rice', 'juice', 'juicer', 'plate', 'cup', 'cutlery', 'knife',
    ],
  },
  {
    mainHints: ['gas', 'commercial', 'industrial', 'shop', 'business', 'work'],
    subHints: [
      'gas', 'lpg', 'cylinder', 'burner', 'scale', 'balance', 'weigh',
      'carwash', 'washer', 'pressure', 'commercial', 'machine', 'generator',
      'pump', 'compressor', 'tool', 'hardware', 'weld', 'pos', 'printer',
    ],
  },
  {
    mainHints: ['home', 'living', 'utility', 'furniture', 'clean', 'decor'],
    subHints: [
      'iron', 'board', 'chair', 'table', 'stand', 'tv stand', 'sofa', 'bed',
      'furniture', 'home', 'living', 'clean', 'vacuum', 'mop', 'bucket',
      'fan', 'heater', 'water', 'dispenser', 'storage', 'rack', 'shelf',
      'mattress', 'curtain', 'decor', 'plastic', 'utility', 'laundry',
    ],
  },
  {
    mainHints: ['electronic', 'light', 'tech', 'audio', 'security', 'electric'],
    subHints: [
      'electronic', 'light', 'bulb', 'led', 'lamp', 'extension', 'cable',
      'socket', 'plug', 'camera', 'cctv', 'security', 'wifi', 'speaker',
      'boombox', 'audio', 'radio', 'sound', 'tv', 'television', 'solar',
      'battery', 'charger', 'power', 'phone', 'watch', 'smart', 'adapter',
    ],
  },
];

function extractPrefix(name: string): { prefix: string; childName: string } | null {
  const parts = name.split(DELIMITER_REGEX).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  return {
    prefix: parts[0],
    childName: parts.slice(1).join(' / '),
  };
}

function scoreKeywordMatch(subText: string, mainText: string): number {
  const s = subText.toLowerCase();
  const m = mainText.toLowerCase();
  let score = 0;

  // Direct word overlap
  const mWords = m.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  for (const w of mWords) {
    if (s.includes(w)) score += 3;
  }

  // Domain keyword groups
  for (const group of KEYWORD_GROUPS) {
    const mainMatches = group.mainHints.some((h) => m.includes(h));
    if (!mainMatches) continue;
    for (const hint of group.subHints) {
      if (s.includes(hint)) score += 2;
    }
  }

  return score;
}

export function buildCategoryTree(
  categories: Category[],
  products: Product[]
): CategoryTree {
  const productCountByCat = new Map<string, number>();
  for (const p of products) {
    productCountByCat.set(p.category_id, (productCountByCat.get(p.category_id) || 0) + 1);
  }

  const categoryById = new Map<string, Category>();
  for (const c of categories) {
    categoryById.set(c.id, c);
  }

  const parentIdBySubId = new Map<string, string>();
  const childrenByMainId = new Map<string, Category[]>();

  // Step 1: Respect explicit parent_id relationships first
  const hasExplicitHierarchy = categories.some(
    (c) => c.parent_id && categoryById.has(c.parent_id) && c.parent_id !== c.id
  );

  let mainPool: Category[] = [];
  let unassigned: Category[] = [];

  if (hasExplicitHierarchy) {
    for (const c of categories) {
      if (c.parent_id && categoryById.has(c.parent_id) && c.parent_id !== c.id) {
        parentIdBySubId.set(c.id, c.parent_id);
        const list = childrenByMainId.get(c.parent_id) || [];
        list.push(c);
        childrenByMainId.set(c.parent_id, list);
      } else {
        mainPool.push(c);
      }
    }
  } else {
    mainPool = [...categories];
  }

  // Step 2: Group delimiter-named categories (e.g., "Kitchen - Blenders") under their parent if present
  if (!hasExplicitHierarchy && mainPool.length > MAX_MAIN_CATEGORIES) {
    const nameMap = new Map<string, Category>();
    for (const c of mainPool) {
      nameMap.set(c.name.toLowerCase().trim(), c);
    }
    const nextMain: Category[] = [];
    for (const c of mainPool) {
      const parsed = extractPrefix(c.name);
      const matchedParent = parsed ? nameMap.get(parsed.prefix.toLowerCase()) : undefined;
      if (matchedParent && matchedParent.id !== c.id) {
        parentIdBySubId.set(c.id, matchedParent.id);
        const list = childrenByMainId.get(matchedParent.id) || [];
        list.push(c);
        childrenByMainId.set(matchedParent.id, list);
      } else {
        nextMain.push(c);
      }
    }
    mainPool = nextMain;
  }

  // Step 3: Ensure at most MAX_MAIN_CATEGORIES (6) main categories on the storefront
  if (mainPool.length > MAX_MAIN_CATEGORIES) {
    const sorted = [...mainPool].sort((a, b) => {
      const aPref = PREFERRED_MAIN_IDS.has(a.id) ? 1 : 0;
      const bPref = PREFERRED_MAIN_IDS.has(b.id) ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;

      const aChild = (childrenByMainId.get(a.id) || []).length;
      const bChild = (childrenByMainId.get(b.id) || []).length;
      if (aChild !== bChild) return bChild - aChild;

      const aCount = productCountByCat.get(a.id) || 0;
      const bCount = productCountByCat.get(b.id) || 0;
      return bCount - aCount;
    });

    const chosenMains = sorted.slice(0, MAX_MAIN_CATEGORIES);
    const chosenIds = new Set(chosenMains.map((c) => c.id));
    unassigned = sorted.slice(MAX_MAIN_CATEGORIES);
    // Preserve original ordering among the chosen main categories
    mainPool = mainPool.filter((c) => chosenIds.has(c.id));
  }

  // Step 4: Nest any overflow categories into their best-matching main category
  if (unassigned.length > 0 && mainPool.length > 0) {
    for (const extra of unassigned) {
      const extraText = `${extra.name} ${extra.description || ''}`;
      let bestMain = mainPool[0];
      let bestScore = -1;

      for (const candidate of mainPool) {
        const candidateText = `${candidate.name} ${candidate.description || ''}`;
        const score = scoreKeywordMatch(extraText, candidateText);
        if (score > bestScore) {
          bestScore = score;
          bestMain = candidate;
        }
      }

      parentIdBySubId.set(extra.id, bestMain.id);
      const list = childrenByMainId.get(bestMain.id) || [];
      list.push(extra);
      childrenByMainId.set(bestMain.id, list);

      // Re-parent any existing children of the demoted category under bestMain
      const nestedChildren = childrenByMainId.get(extra.id);
      if (nestedChildren && nestedChildren.length > 0) {
        for (const grandChild of nestedChildren) {
          parentIdBySubId.set(grandChild.id, bestMain.id);
          list.push(grandChild);
        }
        childrenByMainId.delete(extra.id);
      }
    }
  }

  const memberIdsById = new Map<string, string[]>();
  const mainCategories: MainCategoryNode[] = mainPool.map((main) => {
    const rawSubs = childrenByMainId.get(main.id) || [];
    const subcategories: SubCategoryNode[] = rawSubs.map((sub) => {
      const parsed = extractPrefix(sub.name);
      const displayName =
        parsed && parsed.prefix.toLowerCase() === main.name.toLowerCase().trim()
          ? parsed.childName
          : sub.name;
      return {
        id: sub.id,
        name: displayName,
        slug: sub.slug,
        description: sub.description,
        count: productCountByCat.get(sub.id) || 0,
        parentId: main.id,
      };
    });

    const directCount = productCountByCat.get(main.id) || 0;
    const subCountSum = subcategories.reduce((sum, s) => sum + s.count, 0);
    const memberIds = [main.id, ...subcategories.map((s) => s.id)];

    memberIdsById.set(main.id, memberIds);
    for (const sub of subcategories) {
      memberIdsById.set(sub.id, [sub.id]);
    }

    return {
      id: main.id,
      name: main.name,
      slug: main.slug,
      description: main.description,
      directCount,
      totalCount: directCount + subCountSum,
      memberIds,
      subcategories,
    };
  });

  return {
    mainCategories,
    parentIdBySubId,
    memberIdsById,
    categoryById,
  };
}
