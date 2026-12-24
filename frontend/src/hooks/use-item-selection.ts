"use client";

import { useState } from "react";

export function useItemSelection<T extends { id: string }>(items: T[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const allSelected =
    items.length > 0 && items.every((item) => selected.has(item.id));

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(items.map((item) => item.id)) : new Set());
  }

  function clear() {
    setSelected(new Set());
  }

  return {
    selected,
    allSelected,
    toggleSelected,
    toggleAll,
    clear,
  };
}
