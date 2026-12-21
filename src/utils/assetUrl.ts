/**
 * Resolve public static asset URLs cleanly across both local dev (`/`),
 * Vite preview, and GitHub Pages subpath deployments (`https://user.github.io/repo/`).
 */
export function assetUrl(rawPath: string): string {
  if (!rawPath) return rawPath;
  if (/^https?:\/\//i.test(rawPath) || rawPath.startsWith('data:')) return rawPath;
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${rawPath.replace(/^\/+/, '')}`;
}
