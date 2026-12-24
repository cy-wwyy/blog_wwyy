export interface CategoryNodeLike {
  id: string;
  name: string;
  parent_id?: string | null;
  sort_order: number;
}

export type CategoryTreeNode<T extends CategoryNodeLike> = T & {
  children: CategoryTreeNode<T>[];
};

function compareCategories(a: CategoryNodeLike, b: CategoryNodeLike): number {
  return a.sort_order - b.sort_order || a.name.localeCompare(b.name, "zh-CN");
}

/** Build a nested category tree from a flat list (children sorted when `sort` is true). */
export function buildCategoryTree<T extends CategoryNodeLike>(
  categories: T[],
  options: { sort?: boolean } = {}
): CategoryTreeNode<T>[] {
  const nodes = new Map<string, CategoryTreeNode<T>>();
  for (const category of categories) {
    nodes.set(category.id, { ...category, children: [] });
  }
  const roots: CategoryTreeNode<T>[] = [];
  for (const category of categories) {
    const node = nodes.get(category.id);
    if (!node) continue;
    const parent = category.parent_id ? nodes.get(category.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  if (options.sort !== false) {
    const sortTree = (list: CategoryTreeNode<T>[]) => {
      list.sort(compareCategories);
      list.forEach((node) => sortTree(node.children));
    };
    sortTree(roots);
  }
  return roots;
}

/** Preorder traversal of the sorted category tree, returning plain category items. */
export function sortCategoriesPreorder<T extends CategoryNodeLike>(
  categories: T[]
): T[] {
  const byId = new Map(categories.map((item) => [item.id, item]));
  const ordered: T[] = [];
  const visit = (node: CategoryTreeNode<T>) => {
    const original = byId.get(node.id);
    if (original) ordered.push(original);
    node.children.forEach(visit);
  };
  buildCategoryTree(categories, { sort: true }).forEach(visit);
  return ordered;
}

/** Flatten a category tree into preorder rows with their depth. */
export function flattenCategoryTree<T extends CategoryNodeLike>(
  categories: T[],
  options: { sort?: boolean } = {}
): Array<{ category: T; depth: number }> {
  const byId = new Map(categories.map((item) => [item.id, item]));
  const result: Array<{ category: T; depth: number }> = [];
  const visit = (node: CategoryTreeNode<T>, depth: number) => {
    const original = byId.get(node.id);
    if (original) result.push({ category: original, depth });
    node.children.forEach((child) => visit(child, depth + 1));
  };
  buildCategoryTree(categories, options).forEach((root) => visit(root, 0));
  return result;
}

/** Flatten categories into indented `<Select>` options. */
export function flattenCategoryOptions<T extends CategoryNodeLike>(
  categories: T[]
): Array<{ id: string; label: string }> {
  return flattenCategoryTree(categories, { sort: false }).map(
    ({ category, depth }) => ({
      id: category.id,
      label: `${"　".repeat(depth)}${depth > 0 ? "└ " : ""}${category.name}`,
    })
  );
}
