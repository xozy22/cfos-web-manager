// Wiederverwendbare clientseitige Pagination (Seitengroesse 100 / 500 / Alle).

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useT } from '../settings';

export const PAGE_SIZES = [100, 500, Infinity] as const;

export function usePagination<T>(items: T[]) {
  const [pageSize, setPageSize] = useState<number>(100);
  const [page, setPage] = useState(0);

  const total = items.length;
  const pageCount = pageSize === Infinity ? 1 : Math.max(1, Math.ceil(total / pageSize));
  // Seite gueltig halten, wenn sich Datenmenge/Seitengroesse aendert
  useEffect(() => { if (page > pageCount - 1) setPage(0); }, [page, pageCount]);

  const pageItems = useMemo(() => {
    if (pageSize === Infinity) return items;
    const start = page * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  const from = total === 0 ? 0 : (pageSize === Infinity ? 1 : page * pageSize + 1);
  const to = pageSize === Infinity ? total : Math.min(total, (page + 1) * pageSize);

  return { pageItems, page, setPage, pageSize, setPageSize, total, pageCount, from, to };
}

interface Props {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  from: number;
  to: number;
  setPage: (p: number) => void;
  setPageSize: (s: number) => void;
}

export function Pagination({ page, pageCount, pageSize, total, from, to, setPage, setPageSize }: Props) {
  const t = useT();
  if (total === 0) return null;
  const isAll = pageSize === Infinity;
  return (
    <div className="pager">
      <div className="pager-info">
        {t('Showing', 'Zeige')} <b>{from.toLocaleString('de')}</b>–<b>{to.toLocaleString('de')}</b> {t('of', 'von')} <b>{total.toLocaleString('de')}</b>
      </div>

      <div className="pager-size">
        <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{t('per page', 'pro Seite')}</span>
        {PAGE_SIZES.map((s) => (
          <button key={String(s)} className={`pager-size-btn ${pageSize === s ? 'active' : ''}`}
            onClick={() => { setPageSize(s); setPage(0); }}>
            {s === Infinity ? t('All', 'Alle') : s}
          </button>
        ))}
      </div>

      {!isAll && pageCount > 1 && (
        <div className="pager-nav">
          <button className="btn-ghost btn-icon btn-sm" disabled={page === 0} onClick={() => setPage(0)} title={t('First page', 'Erste Seite')}><ChevronsLeft size={15} /></button>
          <button className="btn-ghost btn-icon btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)} title={t('Back', 'Zurueck')}><ChevronLeft size={15} /></button>
          <span className="pager-page">{t('Page', 'Seite')} <b>{page + 1}</b> / {pageCount}</span>
          <button className="btn-ghost btn-icon btn-sm" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)} title={t('Next', 'Weiter')}><ChevronRight size={15} /></button>
          <button className="btn-ghost btn-icon btn-sm" disabled={page >= pageCount - 1} onClick={() => setPage(pageCount - 1)} title={t('Last page', 'Letzte Seite')}><ChevronsRight size={15} /></button>
        </div>
      )}
    </div>
  );
}
