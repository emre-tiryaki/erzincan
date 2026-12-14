import { useEffect, useState } from 'react';

export const routes = ['harita', 'plan', 'gecikme', 'secenekler'] as const;
export type Route = (typeof routes)[number];

const read = (): Route => {
  const h = window.location.hash.slice(1);
  return (routes as readonly string[]).includes(h) ? (h as Route) : 'harita';
};

export function useRoute(): Route {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const go = (r: Route) => {
  window.location.hash = r;
};
