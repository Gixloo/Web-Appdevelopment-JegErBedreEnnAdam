import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Dokken nederst: pausen / neste sett / «til økta» og menyen, festet sammen. Måler høyden sin og
 * setter --dock-h på <html>, så sidene får akkurat nok luft nederst og ingenting dekkes.
 * The bottom dock; publishes its height as --dock-h so pages pad exactly enough.
 */
export function Dock({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const set = () => document.documentElement.style.setProperty('--dock-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref}>{children}</div>;
}
