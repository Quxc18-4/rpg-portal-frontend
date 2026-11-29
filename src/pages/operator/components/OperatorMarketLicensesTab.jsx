import { useMemo, useRef, useState } from 'react';
import { operatorApi } from '../../../api/services/operator.api';
import { marketApi } from '../../../api/services/market.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import { formatDateTime } from '../../../utils/date.util';
import CurrencyDisplay from '../../../components/rpg/CurrencyDisplay';
import ItemSlotCell from '../../../components/rpg/ItemSlotCell';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';

const BETS_PAGE_SIZE = 10;
const HOUSE_TAX_RATE = 0.05; // 5% theo HOUSE_TAX_RATE ở Backend

function resolveAuctionExpiry(row) {
  return row?.expireAt || row?.expiresAt || row?.expiredAt || row?.endTime || row?.soldAt || null;
}

function getBetStatusVariant(status) {
  switch (status) {
    case 'CONFIRMED':
    case 'WON':
      return 'emerald';
    case 'PENDING_DEBIT':
      return 'amber';
    case 'FAILED':
    case 'LOST':
      return 'crimson';
    default:
      return 'neutral'; // REFUNDED
  }
}

export default function OperatorMarketLicensesTab({ onInspectTarget, lang = 'vi' }) {
  const ledgerSectionRef = useRef(null);

  // Auction detail modal state
  const [selectedAuction, setSelectedAuction] = useState(null);

  // License Betting Pools filter state
  const [licenseSearchInput, setLicenseSearchInput] = useState('');
  const [licenseSearch, setLicenseSearch] = useState('');
  const [betPoolFilter, setBetPoolFilter] = useState('ALL');
  const [licensePage, setLicensePage] = useState(1);

  // License Bets Ledger filter, sort & pagination state
  const [selectedBetItemId, setSelectedBetItemId] = useState('');
  const [betStatusFilter, setBetStatusFilter] = useState('ALL');
  const [betSortBy, setBetSortBy] = useState('newest');
  const [betPage, setBetPage] = useState(1);

  const { data: auctionsData, loading: auctionsLoading } = useAsyncData(
    () => operatorApi.getAuctions({ page: 1, limit: 25 }),
    []
  );

  const { data: licensesData, loading: licensesLoading } = useAsyncData(() => {
    const params = { page: licensePage, limit: 10 };
    if (licenseSearch.trim()) params.q = licenseSearch.trim();
    if (betPoolFilter === 'ACTIVE_RACE') params.status = 'active';
    return marketApi.getLicenses(params);
  }, [licensePage, licenseSearch, betPoolFilter]);

  const {
    data: licenseBetsData,
    loading: licenseBetsLoading,
    reload: reloadBets,
  } = useAsyncData(() => operatorApi.getLicenseBets({ page: 1, limit: 100 }), []);

  const handleLicenseSearchSubmit = (e) => {
    e.preventDefault();
    setLicensePage(1);
    setLicenseSearch(licenseSearchInput.trim());
  };

  const handleFilterTicketsForPool = (itemId) => {
    const isSame = selectedBetItemId === itemId;
    setSelectedBetItemId(isSame ? '' : itemId);
    setBetPage(1);
    if (!isSame && ledgerSectionRef.current) {
      ledgerSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const auctionsList = Array.isArray(auctionsData?.items) ? auctionsData.items : [];
  const rawLicensesList = Array.isArray(licensesData?.items) ? licensesData.items : [];
  const rawLicensePage = licensesData?.pagination || {};
  const licensePagination = {
    page: Number(rawLicensePage.page || licensePage),
    totalPages: Math.max(1, Number(rawLicensePage.totalPages ?? rawLicensePage.pages ?? 1)),
    total: Number(rawLicensePage.totalItems ?? rawLicensePage.total ?? rawLicensesList.length),
  };

  const allBetsList = useMemo(() => {
    if (Array.isArray(licenseBetsData?.items)) return licenseBetsData.items;
    if (Array.isArray(licenseBetsData?.bets)) return licenseBetsData.bets;
    if (Array.isArray(licenseBetsData)) return licenseBetsData;
    return [];
  }, [licenseBetsData]);

  // Tổng hợp quỹ cược thực tế theo itemId dựa trên field chuẩn: candidateUsername, amount, status
  const betStatsByItemId = useMemo(() => {
    const map = new Map();
    for (const b of allBetsList) {
      const id = b.itemId;
      if (!id) continue;
      if (!map.has(id)) {
        map.set(id, {
          activeStake: 0,
          activeCount: 0,
          totalTickets: 0,
          byCandidateLower: new Map(),
          rawCandidateNames: new Map(),
        });
      }
      const entry = map.get(id);
      const amt = Number(b.amount || 0);
      const st = String(b.status || '').toUpperCase();
      entry.totalTickets += 1;

      // Quỹ kèo đang mở gồm các phiếu CONFIRMED (và PENDING_DEBIT đang chờ plugin trừ tiền)
      if (st === 'CONFIRMED' || st === 'PENDING_DEBIT') {
        entry.activeStake += amt;
        entry.activeCount += 1;
        const candName = b.candidateUsername || 'Unknown';
        const lowerKey = String(candName).trim().toLowerCase();
        entry.byCandidateLower.set(lowerKey, (entry.byCandidateLower.get(lowerKey) || 0) + amt);
        if (!entry.rawCandidateNames.has(lowerKey)) {
          entry.rawCandidateNames.set(lowerKey, candName);
        }
      }
    }
    return map;
  }, [allBetsList]);

  const filteredLicensesList = useMemo(() => {
    return rawLicensesList.filter((row) => {
      const isBettingOpen = Boolean(row.raceStatus?.isBettingOpen);
      const activeRacers = Number(row.raceStatus?.activeRacersCount || 0);
      if (betPoolFilter === 'BETTING_OPEN') return isBettingOpen;
      if (betPoolFilter === 'LOCKED_80') return !isBettingOpen && activeRacers > 0;
      if (betPoolFilter === 'HOT_RACE') return Boolean(row.raceStatus?.isHotRace);
      return true;
    });
  }, [rawLicensesList, betPoolFilter]);

  const processedBets = useMemo(() => {
    const filtered = allBetsList.filter((b) => {
      if (selectedBetItemId && b.itemId !== selectedBetItemId) return false;
      const st = String(b.status || '').toUpperCase();
      if (betStatusFilter !== 'ALL' && st !== betStatusFilter) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const amtA = Number(a.amount || 0);
      const amtB = Number(b.amount || 0);
      const tA = Date.parse(a.createdAt || 0);
      const tB = Date.parse(b.createdAt || 0);
      if (betSortBy === 'amount_desc') return amtB - amtA;
      if (betSortBy === 'amount_asc') return amtA - amtB;
      if (betSortBy === 'oldest') return tA - tB;
      return tB - tA;
    });
  }, [allBetsList, selectedBetItemId, betStatusFilter, betSortBy]);

  const totalBetPages = Math.max(1, Math.ceil(processedBets.length / BETS_PAGE_SIZE));
  const safeBetPage = Math.min(betPage, totalBetPages);
  const visibleBets = processedBets.slice(
    (safeBetPage - 1) * BETS_PAGE_SIZE,
    safeBetPage * BETS_PAGE_SIZE
  );

  // ==================== CỘT BẢNG ====================
  const auctionColumns = [
    {
      key: 'item',
      width: '44%',
      header: lang === 'vi' ? 'VẬT PHẨM ĐẤU GIÁ' : 'AUCTION ITEM',
      render: (row) => (
        <div className="flex items-center gap-2.5 font-mono text-xs">
          <ItemSlotCell item={row.item} size="sm" onClick={() => setSelectedAuction(row)} />
          <div>
            <div className="font-bold text-ink-primary">
              {row.item?.displayName || row.item?.type || 'ITEM'} x{row.item?.amount ?? 1}
            </div>
            <div className="text-[11px] text-ink-secondary">
              Seller: <strong>{row.seller?.username || 'Unknown'}</strong>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      width: '26%',
      header: lang === 'vi' ? 'GIÁ NIÊM YẾT' : 'LISTED PRICE',
      align: 'right',
      render: (row) => <CurrencyDisplay currency={row.price || 0} compact />,
    },
    {
      key: 'status',
      width: '30%',
      header: lang === 'vi' ? 'HẠN ĐẤU GIÁ // CHI TIẾT' : 'EXPIRY // INSPECT',
      align: 'right',
      render: (row) => {
        const expiryVal = resolveAuctionExpiry(row);
        return (
          <div className="flex flex-col items-end gap-1 font-mono text-xs">
            <div className="flex items-center gap-1.5">
              <StatusTag
                label={row.status || 'ACTIVE'}
                variant={row.status === 'ACTIVE' ? 'emerald' : 'neutral'}
              />
              <button
                type="button"
                onClick={() => setSelectedAuction(row)}
                className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold hover:bg-ink-primary hover:text-white"
              >
                [CHI TIẾT]
              </button>
            </div>
            <div className="text-[10px] text-ink-secondary">
              {expiryVal
                ? `${lang === 'vi' ? 'Hết hạn:' : 'Exp:'} ${formatDateTime(expiryVal, lang)}`
                : formatDateTime(row.listedAt, lang)}
            </div>
          </div>
        );
      },
    },
  ];

  const licenseBettingColumns = [
    {
      key: 'pool',
      width: '30%',
      header: lang === 'vi' ? 'KÈO GIẤY PHÉP // TRẠNG THÁI' : 'BETTING POOL // STATE',
      render: (row) => {
        const isOpen = Boolean(row.raceStatus?.isBettingOpen);
        const activeRacers = Number(row.raceStatus?.activeRacersCount || 0);

        return (
          <div className="space-y-1">
            <div className="font-sans text-sm font-bold text-ink-primary">
              {row.displayName || row.itemId}
            </div>
            <div className="text-[10px] text-ink-secondary">{row.itemId}</div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {row.raceStatus?.isHotRace && <StatusTag label="HOT RACE" variant="amber" />}
              {isOpen ? (
                <StatusTag
                  label={lang === 'vi' ? 'ĐANG MỞ CƯỢC' : 'BETTING OPEN'}
                  variant="emerald"
                />
              ) : activeRacers > 0 ? (
                <StatusTag
                  label={lang === 'vi' ? 'KHÓA CƯỢC >=80%' : 'LOCKED >=80%'}
                  variant="crimson"
                />
              ) : (
                <StatusTag
                  label={lang === 'vi' ? 'CHƯA CÓ CỬA ĐUA' : 'NO RACERS'}
                  variant="neutral"
                />
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'odds',
      width: '44%',
      header: lang === 'vi' ? 'CỬA ĐUA & TỶ LỆ PARIMUTUEL' : 'CANDIDATES & PARIMUTUEL ODDS',
      render: (row) => {
        const id = row.itemId;
        const investors = Array.isArray(row.topInvestors) ? row.topInvestors : [];
        const betStat = betStatsByItemId.get(id);
        const activePool = betStat?.activeStake || 0;

        if (investors.length === 0 && !betStat) {
          return (
            <span className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? '[CHƯA PHÁT SINH CƯỢC]' : '[NO BETS RECORDED]'}
            </span>
          );
        }

        const candidates =
          investors.length > 0
            ? investors.slice(0, 3).map((inv) => {
                const lowerKey = String(inv.username || '').trim().toLowerCase();
                const stakedOnCandidate = betStat?.byCandidateLower.get(lowerKey) || 0;
                const poolSharePct =
                  activePool > 0 ? ((stakedOnCandidate / activePool) * 100).toFixed(0) : '0';
                const losePool = Math.max(0, activePool - stakedOnCandidate);
                const multiplier =
                  stakedOnCandidate > 0
                    ? (1 + (losePool * (1 - HOUSE_TAX_RATE)) / stakedOnCandidate).toFixed(2)
                    : null;
                return {
                  username: inv.username,
                  racePct: inv.progressPercent ?? 0,
                  stakedOnCandidate,
                  poolSharePct,
                  multiplier,
                };
              })
            : [...(betStat?.byCandidateLower.entries() || [])].map(
                ([lowerKey, stakedOnCandidate]) => {
                  const poolSharePct =
                    activePool > 0 ? ((stakedOnCandidate / activePool) * 100).toFixed(0) : '0';
                  const losePool = Math.max(0, activePool - stakedOnCandidate);
                  const multiplier =
                    stakedOnCandidate > 0
                      ? (1 + (losePool * (1 - HOUSE_TAX_RATE)) / stakedOnCandidate).toFixed(2)
                      : null;
                  return {
                    username: betStat.rawCandidateNames.get(lowerKey) || lowerKey,
                    racePct: null,
                    stakedOnCandidate,
                    poolSharePct,
                    multiplier,
                  };
                }
              );

        return (
          <div className="space-y-1.5 text-[11px] tabular-nums">
            {candidates.map((c) => (
              <div
                key={c.username}
                className="border-b border-border-subtle pb-1 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <strong className="text-ink-primary">{c.username}</strong>
                  <div className="flex items-center gap-1.5">
                    {c.racePct !== null && (
                      <span className="text-[10px] text-ink-secondary">
                        ({lang === 'vi' ? 'Đua' : 'Race'}: {c.racePct}%)
                      </span>
                    )}
                    <StatusTag label={`Quỹ: ${c.poolSharePct}%`} variant="amber" />
                    {c.multiplier && <StatusTag label={`x${c.multiplier}`} variant="emerald" />}
                  </div>
                </div>
                {c.stakedOnCandidate > 0 && (
                  <div className="mt-0.5 text-right">
                    <CurrencyDisplay currency={c.stakedOnCandidate} compact />
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      },
    },
    {
      key: 'controls',
      width: '26%',
      align: 'right',
      header: lang === 'vi' ? 'QUỸ KÈO // SỔ PHIẾU' : 'ACTIVE POOL // TICKETS',
      render: (row) => {
        const id = row.itemId;
        const betStat = betStatsByItemId.get(id);
        const activePool = betStat?.activeStake || 0;
        const isSelected = selectedBetItemId === id;

        return (
          <div className="flex flex-col items-end gap-1.5 tabular-nums">
            <CurrencyDisplay currency={activePool} compact />
            <div className="text-[10px] text-ink-secondary">
              {betStat?.activeCount || 0} {lang === 'vi' ? 'phiếu vòng này' : 'active tickets'}
            </div>
            <button
              type="button"
              onClick={() => handleFilterTicketsForPool(id)}
              className={`border border-border-strong px-2 py-0.5 text-[10px] font-bold ${
                isSelected
                  ? 'bg-ink-primary text-white'
                  : 'bg-canvas text-ink-primary hover:bg-subheader'
              }`}
            >
              {isSelected
                ? lang === 'vi'
                  ? '[ĐANG LỌC // BỎ LỌC]'
                  : '[FILTERING // CLEAR]'
                : lang === 'vi'
                ? '[SOI PHIẾU DƯỚI]'
                : '[VIEW TICKETS]'}
            </button>
          </div>
        );
      },
    },
  ];

  const betLedgerColumns = [
    {
      key: 'bettor',
      width: '25%',
      header: lang === 'vi' ? 'NGƯỜI ĐẶT CƯỢC' : 'BETTOR',
      render: (row) => {
        const bettor = row.bettorUsername || 'Unknown';
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <strong className="text-ink-primary">{bettor}</strong>
              {bettor !== 'Unknown' && (
                <button
                  type="button"
                  onClick={() => onInspectTarget?.(bettor)}
                  className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-accent-emerald hover:bg-subheader"
                >
                  [SOI 360]
                </button>
              )}
            </div>
            <div className="text-[10px] text-ink-secondary">
              {formatDateTime(row.createdAt, lang)}
            </div>
          </div>
        );
      },
    },
    {
      key: 'target',
      width: '31%',
      header: lang === 'vi' ? 'KÈO GIẤY PHÉP // CỬA ĐẶT' : 'LICENSE // CANDIDATE',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-bold text-ink-primary">{row.itemDisplayName || row.itemId}</div>
          <div className="text-[11px] text-ink-secondary">
            {lang === 'vi' ? 'Đặt vào' : 'Candidate'}:{' '}
            <strong className="text-accent-emerald">{row.candidateUsername || 'Unknown'}</strong>
          </div>
          {row.winnerUsername && (
            <div className="text-[10px] text-ink-secondary">
              Winner: <strong>{row.winnerUsername}</strong>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'stake',
      width: '24%',
      align: 'right',
      header: lang === 'vi' ? 'TIỀN CƯỢC // TRẢ THƯỞNG' : 'STAKE // PAYOUT',
      render: (row) => {
        const payout = Number(row.payoutAmount || 0);
        return (
          <div className="space-y-0.5 tabular-nums">
            <CurrencyDisplay currency={row.amount || 0} compact />
            {payout > 0 && (
              <div className="text-[10px] font-semibold text-accent-emerald">
                +{payout.toLocaleString()} Đồng
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      width: '20%',
      align: 'right',
      header: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
      render: (row) => {
        const st = String(row.status || 'PENDING_DEBIT').toUpperCase();
        return (
          <div className="flex flex-col items-end gap-1">
            <StatusTag label={st} variant={getBetStatusVariant(st)} />
            {row.failReason && (
              <span className="text-[10px] text-accent-crimson">{row.failReason}</span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Cột trái: Phiên đấu giá toàn server */}
        <div className="space-y-3 lg:col-span-5">
          <div className="border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs font-bold uppercase text-ink-primary">
            [LIVE AUCTIONS // {lang === 'vi' ? 'PHIÊN ĐẤU GIÁ TOÀN SERVER' : 'SERVER AUCTIONS'}]
          </div>
          <DataTable
            columns={auctionColumns}
            rows={auctionsList}
            rowKey={(row, idx) => row.id || idx}
            loading={auctionsLoading}
          />
        </div>

        {/* Cột phải: Giám sát tỷ lệ Parimutuel & Quỹ kèo giấy phép */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
            <span className="font-bold uppercase text-ink-primary">
              [LICENSE BETTING POOLS //{' '}
              {lang === 'vi' ? 'GIÁM SÁT QUỸ & TỶ LỆ CƯỢC' : 'POOLS & PARIMUTUEL ODDS'}]
            </span>
            <span className="text-[11px] text-ink-secondary tabular-nums">
              {lang === 'vi' ? 'TỔNG KÈO' : 'POOLS'}:{' '}
              <strong className="text-ink-primary">{licensePagination.total}</strong>
            </span>
          </div>

          <form
            onSubmit={handleLicenseSearchSubmit}
            className="flex flex-wrap items-center gap-2 border border-border-strong bg-surface p-2.5 font-mono text-xs"
          >
            <input
              type="text"
              value={licenseSearchInput}
              onChange={(e) => setLicenseSearchInput(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm tên vật phẩm / mã kèo...' : 'Search pool...'}
              className="min-w-[140px] flex-1 border border-border-strong bg-canvas px-2.5 py-1 text-xs"
            />
            <select
              value={betPoolFilter}
              onChange={(e) => {
                setLicensePage(1);
                setBetPoolFilter(e.target.value);
              }}
              className="border border-border-strong bg-canvas px-2 py-1 text-xs font-semibold"
            >
              <option value="ALL">ALL POOLS</option>
              <option value="BETTING_OPEN">
                {lang === 'vi' ? 'ĐANG MỞ CƯỢC (<80%)' : 'BETTING OPEN (<80%)'}
              </option>
              <option value="LOCKED_80">
                {lang === 'vi' ? 'KHÓA CƯỢC (>=80%)' : 'LOCKED (>=80%)'}
              </option>
              <option value="HOT_RACE">HOT RACE</option>
            </select>
            <button
              type="submit"
              className="border border-border-strong bg-ink-primary px-3 py-1 font-bold text-white"
            >
              [LỌC]
            </button>
          </form>

          <DataTable
            columns={licenseBettingColumns}
            rows={filteredLicensesList}
            rowKey={(row, idx) => row.itemId || row.id || idx}
            loading={licensesLoading}
          />

          <div className="flex items-center justify-between border border-border-strong bg-surface px-3 py-2 font-mono text-xs tabular-nums">
            <span className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? 'HIỂN THỊ' : 'SHOWING'} {filteredLicensesList.length} /{' '}
              {licensePagination.total}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={licensePage <= 1}
                onClick={() => setLicensePage((p) => Math.max(1, p - 1))}
                className="border border-border-strong bg-canvas px-2 py-0.5 font-bold disabled:opacity-40"
              >
                {'< TRƯỚC'}
              </button>
              <span className="font-bold text-ink-primary">
                {licensePagination.page} / {licensePagination.totalPages}
              </span>
              <button
                type="button"
                disabled={licensePage >= licensePagination.totalPages}
                onClick={() => setLicensePage((p) => p + 1)}
                className="border border-border-strong bg-canvas px-2 py-0.5 font-bold disabled:opacity-40"
              >
                {'SAU >'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tầng dưới toàn chiều rộng: Sổ cái phiếu cược toàn server */}
      <div ref={ledgerSectionRef} className="space-y-3 scroll-mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold uppercase text-ink-primary">
              [LICENSE BETS LEDGER //{' '}
              {lang === 'vi' ? 'SỔ CÁI PHIẾU CƯỢC TOÀN SERVER' : 'ALL BETTING TICKETS'}]
            </span>
            {selectedBetItemId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBetItemId('');
                  setBetPage(1);
                }}
                className="border border-border-strong bg-accent-amber px-2 py-0.5 text-[10px] font-bold text-white"
              >
                [KÈO: {selectedBetItemId} — XÓA LỌC]
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => reloadBets()}
              className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold hover:bg-subheader"
            >
              [REFRESH]
            </button>

            <select
              value={betStatusFilter}
              onChange={(e) => {
                setBetStatusFilter(e.target.value);
                setBetPage(1);
              }}
              className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold"
            >
              <option value="ALL">STATUS: ALL</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="PENDING_DEBIT">PENDING_DEBIT</option>
              <option value="WON">WON</option>
              <option value="LOST">LOST</option>
              <option value="REFUNDED">REFUNDED</option>
              <option value="FAILED">FAILED</option>
            </select>

            <select
              value={betSortBy}
              onChange={(e) => {
                setBetSortBy(e.target.value);
                setBetPage(1);
              }}
              className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold"
            >
              <option value="newest">
                {lang === 'vi' ? 'SẮP XẾP: MỚI NHẤT' : 'SORT: NEWEST'}
              </option>
              <option value="oldest">
                {lang === 'vi' ? 'SẮP XẾP: CŨ NHẤT' : 'SORT: OLDEST'}
              </option>
              <option value="amount_desc">
                {lang === 'vi' ? 'TIỀN CƯỢC: CAO -> THẤP' : 'STAKE: HIGH -> LOW'}
              </option>
              <option value="amount_asc">
                {lang === 'vi' ? 'TIỀN CƯỢC: THẤP -> CAO' : 'STAKE: LOW -> HIGH'}
              </option>
            </select>
          </div>
        </div>

        <DataTable
          columns={betLedgerColumns}
          rows={visibleBets}
          rowKey={(row, idx) => row.betId || idx}
          loading={licenseBetsLoading}
        />

        <div className="flex items-center justify-between border border-border-strong bg-surface px-4 py-2 font-mono text-xs tabular-nums">
          <span className="text-ink-secondary">
            {lang === 'vi' ? 'TỔNG PHIẾU CƯỢC' : 'TOTAL TICKETS'}:{' '}
            <strong className="text-ink-primary">{processedBets.length}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeBetPage <= 1}
              onClick={() => setBetPage((p) => Math.max(1, p - 1))}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
            >
              {'< TRƯỚC'}
            </button>
            <span className="font-bold text-ink-primary">
              {safeBetPage} / {totalBetPages}
            </span>
            <button
              type="button"
              disabled={safeBetPage >= totalBetPages}
              onClick={() => setBetPage((p) => Math.min(totalBetPages, p + 1))}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
            >
              {'SAU >'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Chi tiết Phiên Đấu Giá */}
      {selectedAuction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedAuction(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border-2 border-border-strong bg-surface p-5 font-mono text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-strong pb-3">
              <div className="font-bold uppercase text-ink-primary">
                [AUCTION LISTING // #{selectedAuction.id}]
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuction(null)}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold hover:bg-subheader"
              >
                [X]
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-start gap-3.5 border border-border-subtle bg-canvas p-3.5">
                <ItemSlotCell item={selectedAuction.item} size="lg" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-ink-primary">
                    {selectedAuction.item?.displayName || selectedAuction.item?.type} x
                    {selectedAuction.item?.amount ?? 1}
                  </div>
                  <div className="text-xs text-ink-secondary">
                    Seller: <strong>{selectedAuction.seller?.username || 'Unknown'}</strong>
                  </div>
                  <div>
                    <CurrencyDisplay currency={selectedAuction.price || 0} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border border-border-subtle bg-canvas p-3.5 text-xs">
                <div>
                  <span className="text-[11px] text-ink-secondary">LISTED AT:</span>
                  <div className="font-bold text-ink-primary">
                    {formatDateTime(selectedAuction.listedAt, lang)}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-ink-secondary">EXPIRES AT:</span>
                  <div className="font-bold text-accent-amber">
                    {formatDateTime(resolveAuctionExpiry(selectedAuction), lang)}
                  </div>
                </div>
              </div>

              {Array.isArray(selectedAuction.item?.lore) &&
                selectedAuction.item.lore.length > 0 && (
                  <div className="border-2 border-mc-tooltip-border bg-mc-tooltip-bg p-3.5 text-xs text-[#AAAAAA]">
                    {selectedAuction.item.lore.map((line, i) => (
                      <div key={i}>{line || '\u00A0'}</div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}