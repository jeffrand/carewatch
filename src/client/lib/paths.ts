export type AppRoute = 'portfolio' | 'incidents' | 'billing' | 'checks' | 'branding';

const KNOWN_ROUTES: AppRoute[] = ['portfolio', 'incidents', 'billing', 'checks', 'branding'];

/**
 * Dynamically detects the application mount prefix (e.g. '' on localhost '/'
 * or '/preview/carewatch' under Mission Control) by stripping known SPA routes.
 */
export function detectBasePath(pathname: string = window.location.pathname): string {
  const trimmed = pathname.replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') return '';

  const segments = trimmed.split('/').filter(Boolean);
  if (segments.length === 0) return '';

  const last = segments[segments.length - 1] as AppRoute;
  if (KNOWN_ROUTES.includes(last)) {
    const baseSegments = segments.slice(0, -1);
    return baseSegments.length > 0 ? `/${baseSegments.join('/')}` : '';
  }

  // Handle two-segment routes like /s/:slug
  if (segments.length >= 2 && segments[segments.length - 2] === 's') {
    const baseSegments = segments.slice(0, -2);
    return baseSegments.length > 0 ? `/${baseSegments.join('/')}` : '';
  }

  return `/${segments.join('/')}`;
}

export function detectCurrentRoute(pathname: string = window.location.pathname): AppRoute {
  const trimmed = pathname.replace(/\/+$/, '');
  const segments = trimmed.split('/').filter(Boolean);
  const last = segments[segments.length - 1] as AppRoute | undefined;
  if (last && KNOWN_ROUTES.includes(last)) {
    return last;
  }
  return 'portfolio';
}

/**
 * Computes a purely relative path (./api/... or ../api/...) from the current
 * browser URL so requests work identically at '/' and '/preview/carewatch/'
 * without ever hardcoding root-only '/api/...'.
 */
export function buildRelativePath(targetSubpath: string): string {
  const cleanTarget = targetSubpath.replace(/^\/+/, '');
  const basePath = detectBasePath(window.location.pathname);
  const currentPathname = window.location.pathname;

  let relativePart = currentPathname;
  if (basePath && currentPathname.startsWith(basePath)) {
    relativePart = currentPathname.slice(basePath.length);
  }
  const routeSegments = relativePart.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);

  // At base root ('/' or '/preview/carewatch/') or single-segment route ('/billing' or '/preview/carewatch/billing'),
  // './' resolves directly to the base directory! For deeper routes (e.g. /s/slug), ascend with '../'.
  const parentUps = currentPathname.endsWith('/')
    ? routeSegments.length
    : Math.max(0, routeSegments.length - 1);

  const prefix = parentUps === 0 ? './' : '../'.repeat(parentUps);
  return `${prefix}${cleanTarget}`;
}

export function buildApiUrl(apiPath: string): string {
  const clean = apiPath.replace(/^\/+/, '').replace(/^api\//, '');
  return buildRelativePath(`api/${clean}`);
}

export function buildPublicStatusUrl(slug: string): string {
  return buildRelativePath(`s/${encodeURIComponent(slug)}`);
}

export function buildRouteUrl(route: AppRoute): string {
  const basePath = detectBasePath(window.location.pathname);
  if (route === 'portfolio') {
    return basePath ? `${basePath}/` : './';
  }
  return basePath ? `${basePath}/${route}` : `./${route}`;
}
