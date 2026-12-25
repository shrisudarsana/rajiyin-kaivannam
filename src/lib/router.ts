export type PublicRoute = '/' | '/explore' | '/dedication';

export function normalizeRoute(pathname: string): PublicRoute {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (cleaned === '/explore') return '/explore';
  if (cleaned === '/dedication') return '/dedication';
  return '/';
}

export function getRouteTitle(route: PublicRoute): string {
  switch (route) {
    case '/explore':
      return 'Explore · Margazhi Collections — ராஜியின் கைவண்ணம்';
    case '/dedication':
      return 'A Dedication to Amma — ராஜியின் கைவண்ணம்';
    default:
      return 'ராஜியின் கைவண்ணம் — Rajiyin Kaivannam';
  }
}
