import { useState } from 'react';
import { formatDateTime } from '../../../utils/date.util';
import ChestGrid from '../ChestGrid';
import CurrencyDisplay from '../CurrencyDisplay';
import ItemSlotCell from '../ItemSlotCell';
import DataTable from '../../ui/DataTable';
import StatusTag from '../../ui/StatusTag';

export default function PlayerMarketHistoryPanel({
  tradesList = [],
  activeAuctionsList = [],
  historyAuctionsList = [],
  loading = false,
  lang = 'vi',
}) {
  const [selectedTradeModal, setSelectedTradeModal] = useState(null);

  const tradeColumns = [
    {
      key: 'partner',
      header: lang === 'vi' ? 'ĐỐI TÁC GIAO DỊCH' : 'TRADE PARTNER',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-bold text-ink-primary">
            {row.perspective?.partner?.username || row.side2?.player?.username || 'Unknown'}
          </div>
          <div className="text-[10px] text-ink-secondary">
            {formatDateTime(row.tradedAt || row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'offered',
      header: lang === 'vi' ? 'ĐÃ ĐƯA RA' : 'OFFERED',
      render: (row) => (
        <div className="font-mono text-xs">
          <CurrencyDisplay currency={row.perspective?.offered?.currency || 0} compact />
          <div className="text-[10px] text-ink-secondary">
            {row.perspective?.offered?.items?.length || 0} items
          </div>
        </div>
      ),
    },
    {
      key: 'received',
      header: lang === 'vi' ? 'NHẬN LẠI // SOI RƯƠNG' : 'RECEIVED // INSPECT',
      align: 'right',
      render: (row) => (
        <div className="flex flex-col items-end gap-1 font-mono text-xs">
          <CurrencyDisplay currency={row.perspective?.received?.currency || 0} compact />
          <button
            type="button"
            onClick={() => setSelectedTradeModal(row)}
            className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold hover:bg-ink-primary hover:text-white"
          >
            [{lang === 'vi' ? 'SOI RƯƠNG' : 'VIEW GRID'}]
          </button>
        </div>
      ),
    },
  ];

  const auctionColumns = [
    {
      key: 'item',
      header: lang === 'vi' ? 'VẬT PHẨM ĐẤU GIÁ' : 'AUCTION ITEM',
      render: (row) => (
        <div className="flex items-center gap-2 font-mono text-xs">
          <ItemSlotCell item={row.item} size="sm" />
          <div>
            <div className="font-bold text-ink-primary">
              {row.item?.displayName || row.item?.type || 'ITEM'} x{row.item?.amount ?? 1}
            </div>
            <div className="text-[10px] text-ink-secondary">
              {formatDateTime(row.soldAt || row.listedAt, lang)}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: lang === 'vi' ? 'GIÁ TRỊ' : 'PRICE',
      align: 'right',
      render: (row) => <CurrencyDisplay currency={row.price || 0} compact />,
    },
    {
      key: 'status',
      header: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
      align: 'right',
      render: (row) => (
        <StatusTag
          label={row.status || 'ACTIVE'}
          variant={row.status === 'SOLD' || row.status === 'ACTIVE' ? 'emerald' : 'neutral'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="border border-border-strong bg-surface px-4 py-2 font-mono text-xs font-bold uppercase text-ink-primary">
          [DIRECT TRADES // {lang === 'vi' ? 'LỊCH SỬ GIAO DỊCH TRỰC TIẾP' : 'TRADES'}]
        </div>
        <DataTable
          columns={tradeColumns}
          rows={tradesList}
          rowKey={(row, idx) => row.id || idx}
          loading={loading}
        />
      </div>

      <div className="space-y-2">
        <div className="border border-border-strong bg-surface px-4 py-2 font-mono text-xs font-bold uppercase text-ink-primary">
          [AUCTION HOUSE //{' '}
          {lang === 'vi' ? 'ĐANG BÁN & LỊCH SỬ ĐẤU GIÁ' : 'ACTIVE & PAST AUCTIONS'}]
        </div>
        <DataTable
          columns={auctionColumns}
          rows={[...activeAuctionsList, ...historyAuctionsList]}
          rowKey={(row, idx) => row.id || idx}
          loading={loading}
        />
      </div>

      {selectedTradeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedTradeModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto border-2 border-border-strong bg-surface p-5 font-mono text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-strong pb-3">
              <div className="font-bold uppercase text-ink-primary">
                [TRADE CHESTS // #{selectedTradeModal.id}]
              </div>
              <button
                type="button"
                onClick={() => setSelectedTradeModal(null)}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold"
              >
                [X]
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-2 border border-border-strong bg-canvas p-3">
                <div className="font-bold">
                  [OFFERED] —{' '}
                  <CurrencyDisplay
                    currency={selectedTradeModal.perspective?.offered?.currency || 0}
                    compact
                  />
                </div>
                <ChestGrid
                  items={selectedTradeModal.perspective?.offered?.items || []}
                  totalSlots={18}
                  mode="index"
                />
              </div>
              <div className="space-y-2 border border-border-strong bg-canvas p-3">
                <div className="font-bold">
                  [RECEIVED] —{' '}
                  <CurrencyDisplay
                    currency={selectedTradeModal.perspective?.received?.currency || 0}
                    compact
                  />
                </div>
                <ChestGrid
                  items={selectedTradeModal.perspective?.received?.items || []}
                  totalSlots={18}
                  mode="index"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}