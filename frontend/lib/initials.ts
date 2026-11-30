/** Up to two initials for an avatar, from the first and last word that start with a letter or
 *  digit, so "(synthetic)" adds none. Array.from keeps a character such as an emoji whole. */
export function initials(name: string): string {
  const all = name.trim().split(/\s+/);
  const words = all.filter((word) => /^[\p{L}\p{N}]/u.test(word));
  const usable = words.length > 0 ? words : all.slice(0, 1);
  const picked = usable.length > 1 ? [usable[0], usable[usable.length - 1]] : usable;
  return picked.map((word) => Array.from(word)[0] ?? "").join("").toUpperCase();
}
