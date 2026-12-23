/** Command palette search: every word must match; earlier and whole-word matches come first. */
export interface PaletteItem {
  title: string;
  /** where it belongs, e.g. the module name */
  context: string;
  href?: string;
  run?: () => void;
}

export function search(items: PaletteItem[], query: string, limit = 12): PaletteItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items.slice(0, limit);
  const scored = items.flatMap((item, order) => {
    const title = item.title.toLowerCase();
    const context = item.context.toLowerCase();
    let score = 0;
    for (const word of words) {
      const at = title.indexOf(word);
      if (at === 0) score += 4;
      else if (at > 0) score += /[a-z0-9]/.test(title[at - 1]) ? 2 : 3;
      else if (context.includes(word)) score += 1;
      else return [];
    }
    return [{ item, order, score }];
  });
  return scored
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((s) => s.item);
}
