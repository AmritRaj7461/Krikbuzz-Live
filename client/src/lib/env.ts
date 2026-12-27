/**
 * Central environment & endpoint resolver supporting both:
 *  - Same-origin dev/Nginx proxy (default: relative `/api` & `window.location.host/ws`)
 *  - Split deployment (e.g., Vercel frontend + Railway/Render backend via VITE_API_URL & VITE_WS_URL)
 */

const RAW_API_BASE = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
const RAW_WS_BASE = (import.meta.env.VITE_WS_URL ?? '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
}

export function getWsUrl(matchId: string, since: number): string {
  const query = `?matchId=${encodeURIComponent(matchId)}&since=${since}`;
  if (RAW_WS_BASE) {
    return RAW_WS_BASE.endsWith('/ws') ? `${RAW_WS_BASE}${query}` : `${RAW_WS_BASE}/ws${query}`;
  }
  if (RAW_API_BASE) {
    const wsBase = RAW_API_BASE.replace(/^http/, 'ws');
    return `${wsBase}/ws${query}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws${query}`;
}
