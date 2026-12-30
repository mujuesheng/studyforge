// Bumped whenever static /data/*.json bundles change so GitHub Pages 10-min HTTP cache never serves stale JSON.
const DATA_CACHE_VERSION = '20261230-30courses-audited-v1';

/**
 * Resolve public static asset URLs cleanly across both local dev (`/`),
 * Vite preview, and GitHub Pages subpath deployments (`https://user.github.io/repo/`).
 */
export function assetUrl(rawPath: string): string {
  if (!rawPath) return rawPath;
  if (/^https?:\/\//i.test(rawPath) || rawPath.startsWith('data:') || rawPath.startsWith('blob:')) {
    return rawPath;
  }
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = rawPath.replace(/^\/+/, '');
  const full = `${normalizedBase}${cleanRel}`;
  if (cleanRel.startsWith('data/') && cleanRel.endsWith('.json')) {
    return `${full}?v=${DATA_CACHE_VERSION}`;
  }
  return full;
}
