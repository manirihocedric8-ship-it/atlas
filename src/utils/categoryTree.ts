import type { Category, Product } from '../types/index.ts';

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

  // Collect explicit parent_id relationships so selecting a parent still includes its children's products
  const childrenByParentId = new Map<string, string[]>();
  for (const c of categories) {
    if (c.parent_id && categoryById.has(c.parent_id) && c.parent_id !== c.id) {
      const list = childrenByParentId.get(c.parent_id) || [];
      list.push(c.id);
      childrenByParentId.set(c.parent_id, list);
    }
  }

  const collectDescendantIds = (rootId: string): string[] => {
    const visited = new Set<string>([rootId]);
    const stack = [...(childrenByParentId.get(rootId) || [])];
    const descendants: string[] = [];
    while (stack.length > 0) {
      const nextId = stack.pop()!;
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      descendants.push(nextId);
      const nested = childrenByParentId.get(nextId);
      if (nested && nested.length > 0) {
        stack.push(...nested);
      }
    }
    return descendants;
  };

  // Every category (including former subcategories) is displayed as a top-level main category
  const memberIdsById = new Map<string, string[]>();
  const mainCategories: MainCategoryNode[] = categories.map((cat) => {
    const directCount = productCountByCat.get(cat.id) || 0;
    const descendants = collectDescendantIds(cat.id);
    const memberIds = [cat.id, ...descendants];
    const totalCount = memberIds.reduce(
      (sum, id) => sum + (productCountByCat.get(id) || 0),
      0
    );

    memberIdsById.set(cat.id, memberIds);

    return {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      directCount,
      totalCount,
      memberIds,
      subcategories: [],
    };
  });

  return {
    mainCategories,
    parentIdBySubId: new Map<string, string>(),
    memberIdsById,
    categoryById,
  };
}
