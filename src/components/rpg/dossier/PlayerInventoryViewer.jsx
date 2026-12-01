import { useState } from 'react';
import ChestGrid from '../ChestGrid';
import ItemSlotCell from '../ItemSlotCell';
import StatusTag from '../../ui/StatusTag';

const MAIN_INVENTORY_SLOTS = Array.from({ length: 27 }, (_, i) => i + 9);
const HOTBAR_SLOTS = Array.from({ length: 9 }, (_, i) => i);

const EQUIPMENT_SLOTS = [
  { slot: 39, labelVi: 'MŨ', labelEn: 'HELMET' },
  { slot: 38, labelVi: 'ÁO', labelEn: 'CHEST' },
  { slot: 37, labelVi: 'QUẦN', labelEn: 'LEGS' },
  { slot: 36, labelVi: 'GIÀY', labelEn: 'BOOTS' },
  { slot: 40, labelVi: 'TAY PHỤ', labelEn: 'OFFHAND' },
];

function unwrapSearchItem(entry) {
  if (!entry || typeof entry !== 'object') return {};
  const core = entry.item && typeof entry.item === 'object' ? entry.item : entry;
  return {
    ...core,
    source: entry.source || core.source || 'INVENTORY',
    slot: entry.slot ?? core.slot,
    bagUuid: entry.bagUuid || core.bagUuid || null,
    bagName: entry.bagName || core.bagName || null,
    mountSlot: entry.mountSlot ?? core.mountSlot,
    mountName: entry.mountName || core.mountName || null,
  };
}

export default function PlayerInventoryViewer({
  inventory = {},
  activeSlot = 1,
  onSearch,
  lang = 'vi',
}) {
  const [inspectedItem, setInspectedItem] = useState(null);
  const [showEnderChest, setShowEnderChest] = useState(false);
  const [openBackpacks, setOpenBackpacks] = useState({});
  const [keyword, setKeyword] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const vanillaInventory = Array.isArray(inventory.vanillaInventory)
    ? inventory.vanillaInventory
    : [];
  const enderChest = Array.isArray(inventory.enderChest) ? inventory.enderChest : [];
  const backpacks = Array.isArray(inventory.backpacks) ? inventory.backpacks : [];

  const slotItemMap = new Map();
  vanillaInventory.forEach((it) => {
    if (it && it.slot !== undefined) slotItemMap.set(Number(it.slot), it);
  });

  const anyBackpackOpen = backpacks.some((b, idx) => Boolean(openBackpacks[b.bagUuid || idx]));

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!onSearch || !keyword.trim()) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await onSearch(keyword.trim());
      setSearchResults(res);
    } catch {
      setSearchResults({ keyword: keyword.trim(), totalMatched: 0, totalQuantity: 0, items: [] });
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-4 border border-border-strong bg-surface p-3.5 sm:p-4">
      {/* Header + Scan */}
      <div className="flex flex-col gap-2.5 border-b border-border-subtle pb-3 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
        <span className="font-bold uppercase text-ink-primary">
          [INVENTORY &amp; BAGS // SLOT #{activeSlot}]
        </span>
        {onSearch && (
          <form onSubmit={handleSearchSubmit} className="flex w-full items-center gap-1.5 sm:w-auto">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm trong mọi túi...' : 'Search all bags...'}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-xs text-ink-primary outline-none focus:border-amber-500 sm:w-56"
            />
            <button
              type="submit"
              disabled={searching}
              className="shrink-0 border border-amber-500 bg-amber-500 px-3 py-1 font-bold text-[#141210] hover:bg-amber-400 disabled:opacity-40"
            >
              {searching ? '[...]' : '[SCAN]'}
            </button>
          </form>
        )}
      </div>

      {/* Kết quả quét vật phẩm xuyên túi */}
      {searchResults && (
        <div className="space-y-1.5 border border-border-strong bg-canvas p-3 font-mono text-xs">
          <div className="flex items-center justify-between gap-2 font-bold">
            <span className="break-all">
              [MATCHED: {searchResults.totalMatched ?? 0} SLOTS (x
              {searchResults.totalQuantity ?? 0}) FOR &quot;{searchResults.keyword}&quot;]
            </span>
            <button
              type="button"
              onClick={() => setSearchResults(null)}
              className="shrink-0 border border-border-strong bg-surface px-1.5 py-0.5 text-[10px] hover:bg-subheader"
            >
              [X]
            </button>
          </div>
          {(searchResults.items || []).map((rawMatch, idx) => {
            const m = unwrapSearchItem(rawMatch);
            return (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-1.5 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ItemSlotCell item={m} size="sm" onClick={() => setInspectedItem(m)} />
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedItem(m);
                      if (m.bagUuid) {
                        setOpenBackpacks((prev) => ({ ...prev, [m.bagUuid]: true }));
                      }
                      if (String(m.source).includes('ENDER')) {
                        setShowEnderChest(true);
                      }
                    }}
                    className="truncate text-left font-bold text-ink-primary hover:text-accent-emerald"
                  >
                    {m.displayName || m.type || 'ITEM'} x{m.amount ?? 1}
                  </button>
                </div>
                <StatusTag
                  label={
                    m.mountName
                      ? `${m.mountName} (${m.source})`
                      : m.bagName
                      ? `${m.bagName} (${m.source}${m.slot !== undefined ? ` #${m.slot}` : ''})`
                      : `${m.source}${m.slot !== undefined ? ` #${m.slot}` : ''}`
                  }
                  variant="emerald"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Khối kho chính: Túi đồ (27 ô) + Hotbar (9 ô) và Trang bị & Tay phụ */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
        <div className="space-y-4 overflow-x-auto">
          <ChestGrid
            title={lang === 'vi' ? 'TÚI ĐỒ CHÍNH (27 Ô)' : 'MAIN INVENTORY (27 SLOTS)'}
            items={vanillaInventory}
            slotIndices={MAIN_INVENTORY_SLOTS}
            mode="slot"
            onSelectItem={(it) => setInspectedItem(it)}
          />
          <ChestGrid
            title={lang === 'vi' ? 'THANH PHÍM TẮT (9 Ô)' : 'HOTBAR (9 SLOTS)'}
            items={vanillaInventory}
            slotIndices={HOTBAR_SLOTS}
            mode="slot"
            onSelectItem={(it) => setInspectedItem(it)}
          />
        </div>

        <div className="w-full border border-border-strong bg-canvas p-3 font-mono text-xs lg:w-auto lg:min-w-[220px]">
          <div className="mb-2.5 border-b border-border-subtle pb-1.5 text-[11px] font-bold uppercase text-ink-primary">
            [{lang === 'vi' ? 'TRANG BỊ & TAY PHỤ' : 'ARMOR & OFFHAND'}]
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-1">
            {EQUIPMENT_SLOTS.map((eq) => {
              const eqItem = slotItemMap.get(eq.slot) || null;
              return (
                <div key={eq.slot} className="flex items-center gap-2.5">
                  <ItemSlotCell
                    item={eqItem}
                    size="md"
                    onClick={eqItem ? () => setInspectedItem(eqItem) : undefined}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-ink-secondary">
                      {lang === 'vi' ? eq.labelVi : eq.labelEn}
                    </div>
                    <div className="truncate text-[11px] font-semibold text-ink-primary">
                      {eqItem ? eqItem.displayName || eqItem.type : '—'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ender Chest */}
      <div className="border border-border-strong bg-canvas p-3 font-mono text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold uppercase text-ink-primary">
              [ENDER CHEST // RƯƠNG ENDER (27 Ô)]
            </span>
            <span className="ml-2 text-[11px] text-ink-secondary">
              ({enderChest.length}/27 items)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowEnderChest((prev) => !prev)}
            className="border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-primary hover:border-amber-500 hover:bg-amber-500 hover:text-[#141210]"
          >
            {showEnderChest
              ? lang === 'vi'
                ? '[ĐÓNG RƯƠNG]'
                : '[CLOSE CHEST]'
              : lang === 'vi'
              ? '[MỞ RƯƠNG]'
              : '[OPEN CHEST]'}
          </button>
        </div>

        {showEnderChest && (
          <div className="mt-3 overflow-x-auto border-t border-border-subtle pt-3">
            <ChestGrid
              items={enderChest}
              totalSlots={27}
              mode="slot"
              onSelectItem={(it) => setInspectedItem(it)}
            />
          </div>
        )}
      </div>

      {/* Backpacks */}
      <div className="space-y-2 border border-border-strong bg-canvas p-3 font-mono text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold uppercase text-ink-primary">
            [BACKPACKS // {lang === 'vi' ? 'TÚI PHỤ & BA LÔ' : 'STORAGE BAGS'}: {backpacks.length}]
          </span>
          {backpacks.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const next = {};
                backpacks.forEach((b, idx) => {
                  next[b.bagUuid || idx] = !anyBackpackOpen;
                });
                setOpenBackpacks(next);
              }}
              className="border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-bold hover:bg-subheader"
            >
              {anyBackpackOpen
                ? lang === 'vi'
                  ? '[ĐÓNG TẤT CẢ TÚI]'
                  : '[COLLAPSE ALL]'
                : lang === 'vi'
                ? '[MỞ TẤT CẢ TÚI]'
                : '[EXPAND ALL]'}
            </button>
          )}
        </div>

        {backpacks.length === 0 ? (
          <div className="text-[11px] text-ink-secondary">
            [{lang === 'vi' ? 'KHÔNG CÓ BA LÔ NÀO TRONG SLOT NÀY' : 'NO BACKPACKS FOUND'}]
          </div>
        ) : (
          <div className="space-y-2.5">
            {backpacks.map((b, idx) => {
              const bagKey = b.bagUuid || idx;
              const isOpen = Boolean(openBackpacks[bagKey]);
              const bagItems = Array.isArray(b.items) ? b.items : [];
              const inferredTotalSlots = Math.max(
                27,
                Number(b.size || b.capacity) ||
                  Math.ceil(
                    (Math.max(0, ...bagItems.map((it) => Number(it.slot ?? 0))) + 1) / 9
                  ) * 9
              );

              return (
                <div key={bagKey} className="border border-border-strong bg-surface p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-ink-primary">
                        {b.bagName || `Backpack #${idx + 1}`}
                      </strong>{' '}
                      <span className="text-[11px] text-ink-secondary">
                        ({b.parentLocation || 'INVENTORY'} #{b.locatedAtSlot ?? '?'}) —{' '}
                        {bagItems.length} items
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenBackpacks((prev) => ({ ...prev, [bagKey]: !prev[bagKey] }))
                      }
                      className={`border px-2.5 py-1 text-[11px] font-bold ${
                        isOpen
                          ? 'border-amber-500 bg-amber-500 text-[#141210]'
                          : 'border-border-strong bg-canvas text-ink-primary hover:bg-subheader'
                      }`}
                    >
                      {isOpen
                        ? lang === 'vi'
                          ? '[ĐÓNG TÚI]'
                          : '[CLOSE BAG]'
                        : lang === 'vi'
                        ? '[MỞ TÚI]'
                        : '[OPEN BAG]'}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="mt-3 overflow-x-auto border-t border-border-subtle pt-3">
                      <ChestGrid
                        items={bagItems}
                        totalSlots={inferredTotalSlots}
                        mode="slot"
                        onSelectItem={(it) => setInspectedItem(it)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal soi chi tiết vật phẩm khi click */}
      {inspectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setInspectedItem(null)}
        >
          <div
            className="w-full max-w-md border-2 border-mc-tooltip-border bg-mc-tooltip-bg p-4 font-mono text-xs text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2">
              <span className="font-bold text-[#55FFFF]">
                {inspectedItem.displayName || inspectedItem.type} x{inspectedItem.amount ?? 1}
              </span>
              <button
                type="button"
                onClick={() => setInspectedItem(null)}
                className="shrink-0 border border-white/30 px-2 py-0.5 text-[#AAAAAA] hover:text-white"
              >
                [X]
              </button>
            </div>
            <div className="mt-2 text-[10px] text-[#55FF55]">
              ID: {inspectedItem.type || 'UNKNOWN'}
            </div>
            <div className="mt-2 max-h-80 space-y-0.5 overflow-y-auto text-[11px] text-[#AAAAAA]">
              {Array.isArray(inspectedItem.lore) && inspectedItem.lore.length > 0 ? (
                inspectedItem.lore.map((line, i) => <div key={i}>{line || '\u00A0'}</div>)
              ) : (
                <div>[NO LORE METADATA]</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}