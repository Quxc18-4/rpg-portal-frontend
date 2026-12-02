import { useState } from 'react';
import StatusTag from '../../../components/ui/StatusTag';
import { formatDateTime } from '../../../utils/date.util';
import { getFamilyLocalizedName, getMobLocalizedName } from '../../../utils/worldLocalization.util';
import WorldTableToolbar from './WorldTableToolbar';

const PAGE_SIZE = 9;

export default function WorldEcosystemsTab({
  ecosystems = [],
  loading = false,
  lang = 'vi',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState('EXTINCT_FIRST');
  const [page, setPage] = useState(1);

  const enriched = ecosystems.map((eco) => ({
    ...eco,
    localizedFamily: getFamilyLocalizedName(eco.familyId || eco.id, lang),
  }));

  const q = searchQuery.trim().toLowerCase();
  const filtered = enriched.filter((eco) => {
    if (!q) return true;
    const speciesText = Object.keys(eco.populations || {})
      .map((sp) => getMobLocalizedName(sp, lang))
      .join(' ');
    return `${eco.localizedFamily} ${speciesText}`.toLowerCase().includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortMode === 'EXTINCT_FIRST') {
      if (a.isExtinct !== b.isExtinct) return a.isExtinct ? -1 : 1;
      return Number(a.totalPopulation || 0) - Number(b.totalPopulation || 0);
    }
    if (sortMode === 'POP_ASC') {
      return Number(a.totalPopulation || 0) - Number(b.totalPopulation || 0);
    }
    return Number(b.totalPopulation || 0) - Number(a.totalPopulation || 0);
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (loading) {
    return (
      <div className="rounded-none border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
        [LOADING MONSTER ECOSYSTEMS...]
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <WorldTableToolbar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder={
          lang === 'vi' ? 'Tìm họ quái hoặc chi loài...' : 'Search monster family or species...'
        }
        sortMode={sortMode}
        onSortChange={(val) => {
          setSortMode(val);
          setPage(1);
        }}
        sortOptions={[
          {
            value: 'EXTINCT_FIRST',
            label: lang === 'vi' ? 'ƯU TIÊN: TUYỆT CHỦNG / SẮP CẠN' : 'SORT: EXTINCT / LOWEST',
          },
          {
            value: 'POP_ASC',
            label: lang === 'vi' ? 'QUÂN SỐ: THẤP -> CAO' : 'POPULATION: LOW -> HIGH',
          },
          {
            value: 'POP_DESC',
            label: lang === 'vi' ? 'QUÂN SỐ: CAO -> THẤP' : 'POPULATION: HIGH -> LOW',
          },
        ]}
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={sorted.length}
        onPageChange={setPage}
        lang={lang}
      />

      {paginatedRows.length === 0 ? (
        <div className="rounded-none border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
          [NO ECOSYSTEM RECORDS]
        </div>
      ) : (
        <div className="animate-fade-slide-up grid gap-4 font-mono text-xs tabular-nums md:grid-cols-2 lg:grid-cols-3">
          {paginatedRows.map((eco) => {
            const speciesEntries = Object.entries(eco.populations || {});
            const totalPop = Math.max(0, Number(eco.totalPopulation || 0));
            return (
              <div
                key={eco.id}
                className={`flex flex-col justify-between rounded-none border-2 bg-surface p-4 transition-colors duration-150 ${
                  eco.isExtinct
                    ? 'border-accent-crimson'
                    : 'border-border-strong hover:border-accent-emerald'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <span className="font-sans text-sm font-bold uppercase text-ink-primary">
                      {eco.localizedFamily}
                    </span>
                    <StatusTag
                      label={eco.isExtinct ? 'TUYỆT CHỦNG // BOSS' : 'ACTIVE'}
                      variant={eco.isExtinct ? 'crimson' : 'emerald'}
                    />
                  </div>

                  {eco.isExtinct && (
                    <div className="rounded-none border border-accent-crimson bg-canvas p-2.5 text-[11px] text-accent-crimson">
                      <strong>[CẢNH BÁO BOSS THẾ GIỚI]:</strong>{' '}
                      {lang === 'vi'
                        ? 'Họ quái đã bị săn cạn, kích hoạt Boss Thế Giới! Quân số đặt lại sau khi hạ Boss.'
                        : 'Family hunted to extinction, triggering World Boss! Resets once Boss is slain.'}
                      {eco.extinctSince > 0 && (
                        <div className="mt-1 text-[10px] text-ink-secondary">
                          {lang === 'vi' ? 'Thời điểm:' : 'Since:'}{' '}
                          {formatDateTime(eco.extinctSince, lang)}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    {speciesEntries.map(([speciesId, count]) => {
                      const numCount = Math.max(0, Number(count || 0));
                      const sharePct =
                        totalPop > 0 ? Math.min(100, Math.round((numCount / totalPop) * 100)) : 0;

                      return (
                        <div
                          key={speciesId}
                          className="space-y-1 border-b border-border-subtle/60 pb-1.5 last:border-b-0"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-ink-primary">
                              {getMobLocalizedName(speciesId, lang)}
                            </span>
                            <strong
                              className={
                                numCount <= 0 ? 'text-accent-crimson' : 'text-ink-primary'
                              }
                            >
                              {numCount.toLocaleString('vi-VN')}
                            </strong>
                          </div>
                          <div className="h-1 w-full rounded-none bg-canvas">
                            <div
                              className={`h-full transition-[width] duration-300 ${
                                numCount <= 0 ? 'bg-accent-crimson' : 'bg-accent-emerald'
                              }`}
                              style={{ width: `${sharePct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border-strong pt-2 font-bold">
                  <span className="text-ink-secondary">
                    {lang === 'vi' ? 'TỔNG QUÂN SỐ:' : 'TOTAL POPULATION:'}
                  </span>
                  <span
                    className={eco.isExtinct ? 'text-accent-crimson' : 'text-accent-emerald'}
                  >
                    {totalPop.toLocaleString('vi-VN')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}