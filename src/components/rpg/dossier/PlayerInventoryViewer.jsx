import { useState } from 'react';
import ChestGrid from '../ChestGrid';
import ItemSlotCell from '../ItemSlotCell';
import StatusTag from '../../ui/StatusTag';

const MAIN_INVENTORY_SLOTS = Array.from({ length: 27 }, (_, i) => i + 9);
const HOTBAR_SLOTS = Array.from({ length: 9 }, (_, i) => i);

const ARMOR_SLOTS = [
  { slot: 39, labelVi: 'MŨ GIÁP', labelEn: 'HELMET' },
  { slot: 38, labelVi: 'ÁO GIÁP', labelEn: 'CHESTPLATE' },
  { slot: 37, labelVi: 'QUẦN GIÁP', labelEn: 'LEGGINGS' },
  { slot: 36, labelVi: 'GIÀY GIÁP', labelEn: 'BOOTS' },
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
  const trinkets = Array.isArray(inventory.trinkets)
    ? inventory.trinkets
    : Array.isArray(inventory.accessories)
    ? inventory.accessories
    : [];

  const slotItemMap = new Map();
  vanillaInventory.forEach((it) => {
    if (it && it.slot !== undefined) slotItemMap.set(Number(it.slot), it);
  });

  const offhandItem = slotItemMap.get(40) || null;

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
    <div className="animate-fade-slide-up space-y-4">
      {/* Thanh tiêu đề + Quét vật phẩm xuyên túi */}
      <div className="flex flex-col gap-2.5 border border-border-strong bg-surface px-4 py-3 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold uppercase text-amber-400">
            [GUILD ARMORY &amp; VAULT // SLOT #{activeSlot}]
          </span>
          <span className="text-[11px] text-ink-secondary">
            ({vanillaInventory.length} {lang === 'vi' ? 'vật phẩm trên người' : 'carried items'})
          </span>
        </div>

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
              className="shrink-0 border border-amber-500 bg-amber-500 px-3 py-1 font-bold text-[#141210] transition-colors hover:bg-amber-400 disabled:opacity-40"
            >
              {searching ? '[...]' : '[SCAN]'}
            </button>
          </form>
        )}
      </div>

      {/* Kết quả quét vật phẩm xuyên túi */}
      {searchResults && (
        <div className="animate-fade-slide-up space-y-2 border border-amber-500/70 bg-surface p-3.5 font-mono text-xs">
          <div className="flex items-center justify-between gap-2 font-bold text-amber-300">
            <span className="break-all">
              [MATCHED: {searchResults.totalMatched ?? 0} SLOTS (x
              {searchResults.totalQuantity ?? 0}) FOR &quot;{searchResults.keyword}&quot;]
            </span>
            <button
              type="button"
              onClick={() => setSearchResults(null)}
              className="shrink-0 border border-border-strong bg-canvas px-2 py-0.5 text-[10px] text-ink-primary hover:border-amber-500"
            >
              [X]
            </button>
          </div>

          <div className="max-h-60 space-y-1.5 overflow-y-auto">
            {(searchResults.items || []).map((rawMatch, idx) => {
              const m = unwrapSearchItem(rawMatch);
              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-1.5 text-[11px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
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
                      className="truncate text-left font-sans text-xs font-bold text-ink-primary hover:text-amber-400"
                    >
                      {m.displayName || m.type || 'ITEM'}{' '}
                      <span className="font-mono text-amber-400">x{m.amount ?? 1}</span>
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
        </div>
      )}

      {/* BỐ CỤC 2 CỘT CHUẨN GUILD ARMORY */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (5 CỘT): GIÁP TRỤ + TAY PHỤ + TRANG SỨC + ITEM INSPECTOR */}
        <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-5">
          {/* 01. Giáp trụ đang mặc */}
          <div className="space-y-2.5">
            <div className="font-mono text-xs font-bold uppercase text-ink-primary">
              [01 // {lang === 'vi' ? 'GIÁP TRỤ ĐANG MẶC' : 'EQUIPPED ARMOR'}]
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ARMOR_SLOTS.map((eq) => {
                const eqItem = slotItemMap.get(eq.slot) || null;
                const isSelected = eqItem && inspectedItem === eqItem;
                return (
                  <div
                    key={eq.slot}
                    onClick={() => eqItem && setInspectedItem(eqItem)}
                    className={`flex items-center gap-2.5 border p-2 transition-colors ${
                      eqItem
                        ? isSelected
                          ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                          : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                        : 'border-border-subtle bg-canvas/60'
                    }`}
                  >
                    <ItemSlotCell item={eqItem} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                        {lang === 'vi' ? eq.labelVi : eq.labelEn}
                      </div>
                      <div className="truncate text-xs font-bold text-ink-primary">
                        {eqItem ? eqItem.displayName || eqItem.type : '—'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 02. Trang bị tay phụ */}
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="font-mono text-xs font-bold uppercase text-ink-primary">
              [02 // {lang === 'vi' ? 'TRANG BỊ TAY PHỤ' : 'OFFHAND SLOT'}]
            </div>
            <div
              onClick={() => offhandItem && setInspectedItem(offhandItem)}
              className={`flex items-center gap-3 border p-2.5 transition-colors ${
                offhandItem
                  ? inspectedItem === offhandItem
                    ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                    : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                  : 'border-border-subtle bg-canvas/60'
              }`}
            >
              <ItemSlotCell item={offhandItem} size="md" />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                  {lang === 'vi' ? 'TAY PHỤ' : 'OFFHAND'}
                </div>
                <div className="truncate text-xs font-bold text-ink-primary">
                  {offhandItem ? offhandItem.displayName || offhandItem.type : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* 03. Phụ kiện & Trang sức */}
          {trinkets.length > 0 && (
            <div className="space-y-2 border-t border-border-subtle pt-3">
              <div className="font-mono text-xs font-bold uppercase text-ink-primary">
                [03 // {lang === 'vi' ? 'PHỤ KIỆN & TRANG SỨC (TRINKETS)' : 'TRINKETS & RELICS'}]
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {trinkets.map((tr, tIdx) => {
                  const tItem = tr.item || tr;
                  const isSel = tItem && inspectedItem === tItem;
                  return (
                    <div
                      key={tr.slot ?? tIdx}
                      onClick={() => tItem && setInspectedItem(tItem)}
                      className={`flex items-center gap-2.5 border p-2 transition-colors ${
                        tItem
                          ? isSel
                            ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                            : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                          : 'border-border-subtle bg-canvas/60'
                      }`}
                    >
                      <ItemSlotCell item={tItem} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                          {tr.slotName || tr.type || 'RELIC'}
                        </div>
                        <div className="truncate text-xs font-bold text-ink-primary">
                          {tItem ? tItem.displayName || tItem.type : '—'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Khung soi chi tiết vật phẩm trực tiếp */}
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="font-bold uppercase text-amber-400">
                [ITEM INSPECTOR // {lang === 'vi' ? 'SOI CHỈ SỐ' : 'RELIC LORE'}]
              </span>
              {inspectedItem && (
                <button
                  type="button"
                  onClick={() => setInspectedItem(null)}
                  className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary hover:text-ink-primary"
                >
                  [CLEAR]
                </button>
              )}
            </div>

            {!inspectedItem ? (
              <div className="border border-border-subtle bg-canvas p-3.5 font-mono text-xs text-ink-secondary">
                {lang === 'vi'
                  ? 'Bấm vào bất kỳ ô trang bị hoặc vật phẩm nào để xem chỉ số chi tiết.'
                  : 'Click any equipment slot or inventory item to inspect its stats and lore.'}
              </div>
            ) : (
              <div
                key={`${inspectedItem.type}-${inspectedItem.displayName}-${inspectedItem.slot}`}
                className="animate-fade-slide-up space-y-2 border border-amber-600/70 bg-canvas p-3.5 font-mono text-xs"
              >
                <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-2">
                  <div>
                    <div className="font-sans text-sm font-bold text-amber-200">
                      {inspectedItem.displayName || inspectedItem.type}{' '}
                      {(inspectedItem.amount ?? 1) > 1 ? `x${inspectedItem.amount}` : ''}
                    </div>
                    <div className="mt-0.5 text-[10px] text-emerald-400">
                      ID: {inspectedItem.type || 'UNKNOWN'}
                    </div>
                  </div>
                </div>

                <div className="max-h-64 space-y-1 overflow-y-auto text-[11px] leading-relaxed text-stone-300">
                  {Array.isArray(inspectedItem.lore) && inspectedItem.lore.length > 0 ? (
                    inspectedItem.lore.map((line, i) =>
                      !line || line.trim() === '' ? (
                        <div key={i} className="h-1.5" />
                      ) : (
                        <div key={i}>{line}</div>
                      )
                    )
                  ) : (
                    <div className="text-ink-secondary">[NO LORE METADATA]</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CỘT PHẢI (7 CỘT): TÚI ĐỒ CHÍNH + HOTBAR + ENDER CHEST + BACKPACKS */}
        <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-7">
          <div className="font-mono text-xs font-bold uppercase text-ink-primary">
            [PLAYER STORAGE // {lang === 'vi' ? 'TÚI ĐỒ CÁ NHÂN' : 'PERSONAL VAULT'}]
          </div>

          <div className="space-y-3 overflow-x-auto">
            <ChestGrid
              title={lang === 'vi' ? 'TÚI ĐỒ CHÍNH (27 Ô)' : 'MAIN INVENTORY (27 SLOTS)'}
              items={vanillaInventory}
              slotIndices={MAIN_INVENTORY_SLOTS}
              mode="slot"
              selectedSlot={inspectedItem?.slot}
              onSelectItem={(it) => it && setInspectedItem(it)}
            />
            <ChestGrid
              title={lang === 'vi' ? 'THANH PHÍM TẮT (9 Ô)' : 'HOTBAR (9 SLOTS)'}
              items={vanillaInventory}
              slotIndices={HOTBAR_SLOTS}
              mode="slot"
              selectedSlot={inspectedItem?.slot}
              onSelectItem={(it) => it && setInspectedItem(it)}
            />
          </div>

          {/* Ender Chest */}
          <div className="border border-border-strong bg-canvas p-3 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold uppercase text-ink-primary">
                  [ENDER CHEST // {lang === 'vi' ? 'RƯƠNG ENDER (27 Ô)' : 'ENDER VAULT (27)'}]
                </span>
                <span className="ml-2 text-[11px] text-ink-secondary tabular-nums">
                  ({enderChest.length}/27 {lang === 'vi' ? 'ô' : 'slots'})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowEnderChest((prev) => !prev)}
                className={`border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  showEnderChest
                    ? 'border-amber-500 bg-amber-500 text-[#141210]'
                    : 'border-border-strong bg-surface text-ink-primary hover:border-amber-500'
                }`}
              >
                {showEnderChest
                  ? lang === 'vi'
                    ? '[ĐÓNG RƯƠNG]'
                    : '[CLOSE VAULT]'
                  : lang === 'vi'
                  ? '[MỞ RƯƠNG]'
                  : '[OPEN VAULT]'}
              </button>
            </div>

            <div className="guild-collapse" data-open={showEnderChest ? 'true' : 'false'}>
              <div className="guild-collapse-inner">
                <div className="mt-3 overflow-x-auto border-t border-border-subtle pt-3">
                  <ChestGrid
                    items={enderChest}
                    totalSlots={27}
                    mode="slot"
                    selectedSlot={inspectedItem?.slot}
                    onSelectItem={(it) => it && setInspectedItem(it)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Backpacks */}
          <div className="space-y-2.5 border border-border-strong bg-canvas p-3 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold uppercase text-ink-primary">
                [BACKPACKS // {lang === 'vi' ? 'BA LÔ MANG THEO' : 'CARRIED BAGS'} (
                {backpacks.length})]
              </span>
              {backpacks.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = {};
                      backpacks.forEach((b, idx) => {
                        next[b.bagUuid || idx] = true;
                      });
                      setOpenBackpacks(next);
                    }}
                    className="border border-border-strong bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-primary hover:border-amber-500"
                  >
                    {lang === 'vi' ? 'MỞ TẤT CẢ' : 'EXPAND ALL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenBackpacks({})}
                    className="border border-border-strong bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-secondary hover:text-ink-primary"
                  >
                    {lang === 'vi' ? 'THU GỌN' : 'COLLAPSE'}
                  </button>
                </div>
              )}
            </div>

            {backpacks.length === 0 ? (
              <div className="text-[11px] text-ink-secondary">
                [{lang === 'vi' ? 'KHÔNG CÓ BA LÔ NÀO TRONG SLOT NÀY' : 'NO BACKPACKS FOUND'}]
              </div>
            ) : (
              <div className="space-y-2">
                {backpacks.map((b, idx) => {
                  const bagKey = b.bagUuid || idx;
                  const isOpen = Boolean(openBackpacks[bagKey]);
                  const bagItems = Array.isArray(b.items) ? b.items : [];
                  const inferredTotalSlots = Math.max(
                    18,
                    Number(b.size || b.capacity) ||
                      Math.ceil(
                        (Math.max(0, ...bagItems.map((it) => Number(it.slot ?? 0))) + 1) / 9
                      ) * 9
                  );

                  return (
                    <div key={bagKey} className="border border-border-strong bg-surface p-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenBackpacks((prev) => ({ ...prev, [bagKey]: !prev[bagKey] }))
                        }
                        className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                      >
                        <div>
                          <span className="mr-1.5 font-bold text-emerald-400">
                            {isOpen ? '[-]' : '[+]'}
                          </span>
                          <strong className="text-ink-primary">
                            {b.bagName || `Backpack #${idx + 1}`}
                          </strong>{' '}
                          <span className="text-[11px] text-ink-secondary">
                            ({b.parentLocation || 'INVENTORY'} #{b.locatedAtSlot ?? '?'})
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-ink-secondary tabular-nums">
                          [{bagItems.length}/{inferredTotalSlots} {lang === 'vi' ? 'Ô' : 'SLOTS'}]
                        </span>
                      </button>

                      <div className="guild-collapse" data-open={isOpen ? 'true' : 'false'}>
                        <div className="guild-collapse-inner">
                          <div className="mt-2.5 overflow-x-auto border-t border-border-subtle pt-2.5">
                            <ChestGrid
                              items={bagItems}
                              totalSlots={inferredTotalSlots}
                              mode="slot"
                              selectedSlot={inspectedItem?.slot}
                              onSelectItem={(it) => it && setInspectedItem(it)}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}