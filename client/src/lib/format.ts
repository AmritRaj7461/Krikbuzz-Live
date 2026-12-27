/**
 * Small shared formatting helpers used across header, chat, and leaderboard UI.
 */

export function initialsOf(name: string, fallback = 'U'): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  return letters || fallback;
}
