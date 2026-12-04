/** 拉丁字母按开头匹配，中文识别词只要出现在职级里即命中。 */
export function isManagerRank(rank: string, prefixes: string[]): boolean {
  const text = rank.trim();
  if (!text) return false;
  return prefixes.some((raw) => {
    const token = raw.trim();
    if (!token) return false;
    if (/^[A-Za-z]+$/.test(token)) {
      const upper = text.toUpperCase();
      const needle = token.toUpperCase();
      if (!upper.startsWith(needle)) return false;
      const next = upper.charAt(needle.length);
      return next === "" || !/[A-Z]/.test(next);
    }
    return text.includes(token);
  });
}
