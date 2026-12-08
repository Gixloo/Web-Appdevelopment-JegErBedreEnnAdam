import { useEffect, useState } from 'react';
import { t } from '../i18n';

/**
 * Plassholder mens en side lastes: grå blokker i samme form som sidene, i stedet for en tom skjerm.
 * Vises først etter 120 ms, så den ikke blinker når siden allerede er forhåndslastet.
 * Placeholder while a page loads, shown only after 120 ms so it never flashes when the page was preloaded.
 */
/** Sann etter 120 ms. True after 120 ms. */
function useDelayed() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShow(true), 120);
    return () => clearTimeout(id);
  }, []);
  return show;
}

/**
 * Rader i samme form som en liste, inne i en side som venter på dataene sine (første besøk). Samme 120 ms-regel.
 * List-shaped rows inside a page that waits for its data on first visit. Same 120 ms rule.
 */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  const show = useDelayed();
  if (!show) return null;
  return (
    <div className="animate-fade" role="status" aria-label={t('Laster', 'Loading')} data-list-skeleton>
      <span className="skeleton mt-6 mb-2.5 h-6 w-40 rounded-lg" aria-hidden="true" />
      <div className="bubble divide-y divide-rule" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-3.5 py-3">
            <span className="skeleton size-11 shrink-0 rounded-xl" />
            <span className="flex flex-1 flex-col gap-2">
              <span className="skeleton h-4 w-1/2 rounded" />
              <span className="skeleton h-3 w-3/4 rounded" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageFallback() {
  const show = useDelayed();
  if (!show) return null;
  return (
    <div className="mx-auto w-full max-w-xl animate-fade" role="status" aria-label={t('Laster', 'Loading')} data-page-fallback>
      <div className="pt-safe">
        <div className="flex min-h-12 items-center px-4 py-1">
          <span className="skeleton h-8 w-40 rounded-lg" />
        </div>
      </div>
      <div className="flex flex-col gap-3 px-3.5 pt-3" aria-hidden="true">
        <span className="skeleton h-28 rounded-[1.25rem]" />
        <span className="skeleton h-16 rounded-[1.25rem]" />
        <span className="skeleton h-16 rounded-[1.25rem]" />
        <span className="skeleton h-16 rounded-[1.25rem]" />
      </div>
    </div>
  );
}
