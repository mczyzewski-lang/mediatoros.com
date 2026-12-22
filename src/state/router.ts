import { useEffect, useState } from 'react';

export interface Route {
  path: string[];
  query: URLSearchParams;
  embed: boolean;
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [pathPart = '/', queryPart = ''] = raw.split('?');
  const query = new URLSearchParams(queryPart);
  return { path: pathPart.split('/').filter(Boolean), query, embed: query.get('embed') === '1' };
}

let embedSticky = false;
let siteLang: 'en' | 'pl' = 'en';

/** The landing page the visitor last saw, so “Back to site” returns to the same language. */
export function setSiteLang(lang: 'en' | 'pl'): void {
  siteLang = lang;
}
export function siteHome(): string {
  return siteLang === 'pl' ? '/pl' : '/';
}

/** Builds an in-app link. Embed mode stays in the URL so a reload keeps it. */
export function href(to: string): string {
  if (!embedSticky || /[?&]embed=1/.test(to)) return `#${to}`;
  return `#${to}${to.includes('?') ? '&' : '?'}embed=1`;
}

export function navigate(to: string): void {
  window.location.hash = href(to).slice(1);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => {
    const r = parse(window.location.hash);
    embedSticky = r.embed;
    return r;
  });
  useEffect(() => {
    const onChange = () => {
      const r = parse(window.location.hash);
      if (r.embed) embedSticky = true;
      setRoute({ ...r, embed: embedSticky });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
