import { useEffect, useRef, useState } from 'react';
import { playerApi } from '../../../api/services/player.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import ChestGrid from '../../../components/rpg/ChestGrid';
import ItemSlotCell from '../../../components/rpg/ItemSlotCell';
import MinecraftText from '../../../components/rpg/MinecraftText';
import {
  getRawItemLore,
  getRawItemName,
  resolveItemClassification,
} from '../../../utils/minecraftItem.util';

const MAIN_INVENTORY_SLOTS = Array.from({ length: 27 }, (_, i) => i + 9);
const HOTBAR_SLOTS = Array.from({ length: 9 }, (_, i) => i);

const ARMOR_ONLY_SLOTS = [
  { slot: 39, key: 'helmet', label: { vi: 'MŨ GIÁP', en: 'HELMET' } },
  { slot: 38, key: 'chestplate', label: { vi: 'ÁO GIÁP', en: 'CHESTPLATE' } },
  { slot: 37, key: 'leggings', label: { vi: 'QUẦN GIÁP', en: 'LEGGINGS' } },
  { slot: 36, key: 'boots', label: { vi: 'GIÀY GIÁP', en: 'BOOTS' } },
];

const OFFHAND_SLOT_DEF = {
  slot: 40,
  key: 'offHand',
  label: { vi: 'TAY PHỤ', en: 'OFF HAND' },
};

export default function PlayerInventoryTab({ activeSlotNumber, lang }) {
  const [inspectedState, setInspectedState] = useState(null);
  const [expandedBags, setExpandedBags] = useState({});

  const containerRef = useRef(null);
  const leftPanelRef = useRef(null);

  const { data: invPayload, loading: invLoading } = useAsyncData(
    async () => {
      try {
        return await playerApi.getMyInventory({ slot: activeSlotNumber });
      } catch {
        return null;
      }
    },
    [activeSlotNumber]
  );

  useEffect(() => {
    if (invLoading) return undefined;
    let rafId = null;

    const updatePosition = () => {
      rafId = null;
      const container = containerRef.current;
      const panel = leftPanelRef.current;
      if (!container || !panel) return;

      if (window.innerWidth < 1024) {
        panel.style.transform = '';
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const containerHeight = container.offsetHeight;
      const panelHeight = panel.offsetHeight;
      const maxOffset = Math.max(0, containerHeight - panelHeight);

      if (maxOffset <= 0) {
        panel.style.transform = '';
        return;
      }

      const topMargin = 84;
      const bottomMargin = 20;
      const anchorTop = Math.min(topMargin, window.innerHeight - panelHeight - bottomMargin);
      const rawOffset = anchorTop - containerRect.top;
      const clampedOffset = Math.max(0, Math.min(rawOffset, maxOffset));

      panel.style.transform = clampedOffset > 0 ? `translate3d(0, ${clampedOffset}px, 0)` : '';
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updatePosition);
    };

    scheduleUpdate();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleUpdate);
      if (containerRef.current) ro.observe(containerRef.current);
      if (leftPanelRef.current) ro.observe(leftPanelRef.current);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (ro) ro.disconnect();
    };
  }, [invLoading]);

  if (invLoading) {
    return (
      <div className="border border-border-strong bg-surface p-8 text-center font-mono text-xs text-ink-secondary">
        [{lang === 'vi' ? 'ĐANG ĐỌC TÚI ĐỒ...' : 'DECODING INVENTORY...'}]
      </div>
    );
  }

  const vanillaInventory = Array.isArray(invPayload?.vanillaInventory)
    ? invPayload.vanillaInventory
    : [];
  const enderChestItems = Array.isArray(invPayload?.enderChest) ? invPayload.enderChest : [];
  const trinketsList = Array.isArray(invPayload?.trinkets) ? invPayload.trinkets : [];
  const backpacksList = Array.isArray(invPayload?.backpacks) ? invPayload.backpacks : [];

  const vanillaSlotMap = new Map(vanillaInventory.map((item) => [Number(item.slot), item]));

  const armorGroup = ARMOR_ONLY_SLOTS.map((def) => ({
    key: def.key,
    selectKey: `armor:${def.slot}`,
    label: def.label[lang],
    item: vanillaSlotMap.get(def.slot) || null,
  }));

  const offhandEntry = {
    key: OFFHAND_SLOT_DEF.key,
    selectKey: `offhand:${OFFHAND_SLOT_DEF.slot}`,
    label: OFFHAND_SLOT_DEF.label[lang],
    item: vanillaSlotMap.get(OFFHAND_SLOT_DEF.slot) || null,
  };

  const trinketsBySlot = new Map(trinketsList.map((t) => [Number(t.slot), t]));
  const trinketGroup = [0, 1, 2, 3].map((slotIdx) => {
    const tItem = trinketsBySlot.get(slotIdx) || trinketsList[slotIdx] || null;
    return {
      key: `trinket_${slotIdx}`,
      selectKey: `trinket:${slotIdx}`,
      label: tItem?.tags?.trinket_type
        ? String(tItem.tags.trinket_type).toUpperCase()
        : `TRINKET #${slotIdx + 1}`,
      item: tItem,
    };
  });

  const firstNonEmptyBagUuid =
    backpacksList.find((b) => Array.isArray(b.items) && b.items.length > 0)?.bagUuid || null;

  const isBagOpen = (bagUuid) => {
    if (expandedBags[bagUuid] !== undefined) return expandedBags[bagUuid];
    return bagUuid === firstNonEmptyBagUuid;
  };

  const toggleBag = (bagUuid) => {
    setExpandedBags((prev) => ({
      ...prev,
      [bagUuid]: !isBagOpen(bagUuid),
    }));
  };

  const toggleAllBags = (openState) => {
    const next = {};
    for (const bag of backpacksList) {
      next[bag.bagUuid] = openState;
    }
    setExpandedBags(next);
  };

  const inspectedItem = inspectedState?.item || null;
  const selectedKey = inspectedState?.key || null;
  const inspectedTier = inspectedItem
    ? resolveItemClassification(inspectedItem, { forceEquipment: inspectedState.forceEquipment })
    : null;
  const inspectedLore = inspectedItem ? getRawItemLore(inspectedItem) : [];

  return (
    <div ref={containerRef} className="grid gap-4 lg:grid-cols-12 lg:items-start">
      {/* Cột trái: Tự động trượt theo tầm mắt khi cuộn túi đồ bên phải */}
      <div
        ref={leftPanelRef}
        className="space-y-4 border border-border-strong bg-surface p-4 will-change-transform lg:col-span-5"
      >
        {/* Category 1: Giáp Trụ */}
        <div className="space-y-2">
          <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
            [01 // {lang === 'vi' ? 'GIÁP TRỤ ĐANG MẶC' : 'EQUIPPED ARMOR'}]
          </div>
          <div className="grid grid-cols-2 gap-2">
            {armorGroup.map((eq) => {
              const isSelected = Boolean(eq.item && selectedKey === eq.selectKey);
              return (
                <div
                  key={eq.key}
                  onClick={() =>
                    eq.item &&
                    setInspectedState({
                      item: eq.item,
                      forceEquipment: true,
                      key: eq.selectKey,
                    })
                  }
                  className={`flex items-center gap-2.5 border p-2 transition-colors ${
                    eq.item
                      ? isSelected
                        ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                        : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                      : 'border-border-subtle bg-canvas/60'
                  }`}
                >
                  <ItemSlotCell
                    item={eq.item}
                    size="md"
                    forceEquipment
                    onClick={(it) =>
                      it &&
                      setInspectedState({
                        item: it,
                        forceEquipment: true,
                        key: eq.selectKey,
                      })
                    }
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-bold text-ink-secondary">
                      {eq.label}
                    </div>
                    <div className="truncate text-xs font-semibold text-ink-primary">
                      {eq.item ? (
                        <MinecraftText
                          text={getRawItemName(eq.item)}
                          defaultColor="#E7E5E4"
                        />
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category 2: Tay Phụ */}
        <div className="space-y-2">
          <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
            [02 // {lang === 'vi' ? 'TRANG BỊ TAY PHỤ' : 'OFF-HAND SLOT'}]
          </div>
          <div
            onClick={() =>
              offhandEntry.item &&
              setInspectedState({
                item: offhandEntry.item,
                forceEquipment: true,
                key: offhandEntry.selectKey,
              })
            }
            className={`flex items-center gap-2.5 border p-2 transition-colors ${
              offhandEntry.item
                ? selectedKey === offhandEntry.selectKey
                  ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                  : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                : 'border-border-subtle bg-canvas/60'
            }`}
          >
            <ItemSlotCell
              item={offhandEntry.item}
              size="md"
              forceEquipment
              onClick={(it) =>
                it &&
                setInspectedState({
                  item: it,
                  forceEquipment: true,
                  key: offhandEntry.selectKey,
                })
              }
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold text-ink-secondary">
                {offhandEntry.label}
              </div>
              <div className="truncate text-xs font-semibold text-ink-primary">
                {offhandEntry.item ? (
                  <MinecraftText
                    text={getRawItemName(offhandEntry.item)}
                    defaultColor="#E7E5E4"
                  />
                ) : (
                  '—'
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Category 3: Phụ Kiện / Trinkets */}
        <div className="space-y-2">
          <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
            [03 // {lang === 'vi' ? 'PHỤ KIỆN & TRANG SỨC (TRINKETS)' : 'TRINKET SLOTS'}]
          </div>
          <div className="grid grid-cols-2 gap-2">
            {trinketGroup.map((eq) => {
              const isSelected = Boolean(eq.item && selectedKey === eq.selectKey);
              return (
                <div
                  key={eq.key}
                  onClick={() =>
                    eq.item &&
                    setInspectedState({
                      item: eq.item,
                      forceEquipment: true,
                      key: eq.selectKey,
                    })
                  }
                  className={`flex items-center gap-2.5 border p-2 transition-colors ${
                    eq.item
                      ? isSelected
                        ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                        : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                      : 'border-border-subtle bg-canvas/60'
                  }`}
                >
                  <ItemSlotCell
                    item={eq.item}
                    size="md"
                    forceEquipment
                    onClick={(it) =>
                      it &&
                      setInspectedState({
                        item: it,
                        forceEquipment: true,
                        key: eq.selectKey,
                      })
                    }
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-bold text-ink-secondary">
                      {eq.label}
                    </div>
                    <div className="truncate text-xs font-semibold text-ink-primary">
                      {eq.item ? (
                        <MinecraftText
                          text={getRawItemName(eq.item)}
                          defaultColor="#E7E5E4"
                        />
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Item Inspector */}
        <div className="space-y-2 border-t border-border-subtle pt-3">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="font-bold uppercase text-amber-400">
              [ITEM INSPECTOR // {lang === 'vi' ? 'SOI CHỈ SỐ' : 'RELIC LORE'}]
            </span>
            {inspectedItem && (
              <button
                type="button"
                onClick={() => setInspectedState(null)}
                className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary hover:text-ink-primary"
              >
                [CLEAR]
              </button>
            )}
          </div>

          {inspectedItem && inspectedTier ? (
            <div
              key={selectedKey || `${inspectedItem.type}-${inspectedItem.slot}`}
              style={{ borderColor: inspectedTier.borderColor }}
              className="animate-fade-slide-up space-y-2 border-2 bg-canvas p-3.5 font-mono text-xs"
            >
              <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-2">
                <div className="min-w-0 font-sans text-sm font-bold">
                  <MinecraftText
                    text={getRawItemName(inspectedItem)}
                    defaultColor={inspectedTier.textColor}
                  />
                  {(inspectedItem.amount ?? 1) > 1 && (
                    <span className="ml-1.5 font-mono text-xs text-amber-400">
                      x{inspectedItem.amount}
                    </span>
                  )}
                </div>

                <span
                  style={{
                    backgroundColor: inspectedTier.badgeBg,
                    color: inspectedTier.badgeText,
                    borderColor: inspectedTier.borderColor,
                  }}
                  className="shrink-0 border px-1.5 py-0.5 text-[10px] font-bold uppercase"
                >
                  {inspectedTier.label}
                </span>
              </div>

              <div className="space-y-1 text-[11px] leading-relaxed">
                {inspectedLore.length > 0 ? (
                  inspectedLore.map((line, i) =>
                    !line || String(line).trim() === '' ? (
                      <div key={i} className="h-1.5" />
                    ) : (
                      <div key={i}>
                        <MinecraftText text={line} defaultColor="#D6D3D1" />
                      </div>
                    )
                  )
                ) : (
                  <div className="text-ink-secondary">[NO LORE METADATA]</div>
                )}
              </div>
            </div>
          ) : (
            <div className="border border-border-subtle bg-canvas p-3.5 font-mono text-[11px] text-ink-secondary">
              {lang === 'vi'
                ? 'Bấm vào bất kỳ ô trang bị hoặc vật phẩm nào để xem chỉ số chi tiết.'
                : 'Click any item slot to inspect attributes and lore.'}
            </div>
          )}
        </div>
      </div>

      {/* Cột phải: Túi đồ chính + Hotbar + EnderChest + Ba lô */}
      <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-7">
        <div className="border-b border-border-subtle pb-2 font-mono text-xs font-bold uppercase text-ink-primary">
          [PLAYER STORAGE // {lang === 'vi' ? 'TÚI ĐỒ CÁ NHÂN' : 'INVENTORY & HOTBAR'}]
        </div>

        <div className="space-y-3 overflow-x-auto">
          <ChestGrid
            gridId="main"
            title={lang === 'vi' ? 'TÚI ĐỒ CHÍNH (27 Ô)' : 'MAIN INVENTORY (27 SLOTS)'}
            items={vanillaInventory}
            slotIndices={MAIN_INVENTORY_SLOTS}
            mode="slot"
            selectedKey={selectedKey}
            onSelectItem={(it, _slot, cellKey) =>
              it && setInspectedState({ item: it, key: cellKey })
            }
          />
          <ChestGrid
            gridId="hotbar"
            title={lang === 'vi' ? 'THANH PHÍM TẮT (9 Ô)' : 'HOTBAR (9 SLOTS)'}
            items={vanillaInventory}
            slotIndices={HOTBAR_SLOTS}
            mode="slot"
            selectedKey={selectedKey}
            onSelectItem={(it, _slot, cellKey) =>
              it && setInspectedState({ item: it, key: cellKey })
            }
          />
        </div>

        {enderChestItems.length > 0 && (
          <div className="overflow-x-auto border-t border-border-subtle pt-3">
            <ChestGrid
              gridId="ender"
              title="ENDER CHEST (27 SLOTS)"
              items={enderChestItems}
              totalSlots={27}
              mode="slot"
              selectedKey={selectedKey}
              onSelectItem={(it, _slot, cellKey) =>
                it && setInspectedState({ item: it, key: cellKey })
              }
            />
          </div>
        )}

        {backpacksList.length > 0 && (
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="font-bold uppercase text-ink-primary">
                [BACKPACKS // {lang === 'vi' ? 'BA LÔ MANG THEO' : 'NESTED BACKPACKS'} (
                {backpacksList.length})]
              </span>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => toggleAllBags(true)}
                  className="border border-border-strong bg-canvas px-2 py-0.5 font-semibold transition-colors hover:border-amber-500 hover:bg-subheader"
                >
                  {lang === 'vi' ? 'MỞ TẤT CẢ' : 'EXPAND ALL'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleAllBags(false)}
                  className="border border-border-strong bg-canvas px-2 py-0.5 font-semibold transition-colors hover:border-amber-500 hover:bg-subheader"
                >
                  {lang === 'vi' ? 'THU GỌN' : 'COLLAPSE ALL'}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {backpacksList.map((bag) => {
                const opened = isBagOpen(bag.bagUuid);
                const cap = Math.max(9, Number(bag.capacity || bag.items?.length || 27));
                const used = Array.isArray(bag.items) ? bag.items.length : 0;

                return (
                  <div key={bag.bagUuid} className="border border-border-strong bg-canvas">
                    <button
                      type="button"
                      onClick={() => toggleBag(bag.bagUuid)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-mono text-xs transition-colors hover:bg-subheader"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-accent-emerald">
                          {opened ? '[-]' : '[+]'}
                        </span>
                        <span className="font-bold text-ink-primary">
                          <MinecraftText text={bag.bagName} defaultColor="#E7E5E4" />
                        </span>
                        <span className="text-[11px] text-ink-secondary">
                          ({bag.parentLocation} #{bag.locatedAtSlot})
                        </span>
                      </div>
                      <span className="font-semibold text-ink-secondary tabular-nums">
                        [{used}/{cap} {lang === 'vi' ? 'Ô' : 'SLOTS'}]
                      </span>
                    </button>

                    <div className="guild-collapse" data-open={opened ? 'true' : 'false'}>
                      <div className="guild-collapse-inner">
                        <div className="overflow-x-auto border-t border-border-subtle bg-surface p-2.5">
                          <ChestGrid
                            gridId={`bag_${bag.bagUuid}`}
                            items={bag.items || []}
                            totalSlots={cap}
                            mode="slot"
                            selectedKey={selectedKey}
                            onSelectItem={(it, _slot, cellKey) =>
                              it && setInspectedState({ item: it, key: cellKey })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}