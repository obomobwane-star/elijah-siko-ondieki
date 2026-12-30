export const PRIMARY_DOMAIN = 'www.elijahsiko.co.ke';
export const ROOT_DOMAIN = 'elijahsiko.co.ke';
export const PRODUCTION_SITE_URL = `https://${PRIMARY_DOMAIN}`;

export function getCanonicalUrl(pathname = '/'): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (cleanPath === '/') return `${PRODUCTION_SITE_URL}/`;
  return `${PRODUCTION_SITE_URL}${cleanPath.replace(/\/+$/, '')}`;
}
