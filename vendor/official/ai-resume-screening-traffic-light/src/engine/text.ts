export function includesText(blob: string, keyword: string): boolean {
  const needle = keyword.trim().toLowerCase();
  if (!needle) return false;
  return blob.toLowerCase().includes(needle);
}

export function splitKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  raw
    .split(/[、,，;；\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .forEach((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(item);
    });
  return list;
}

export function joinKeywords(list: string[]): string {
  return list.join("、");
}
