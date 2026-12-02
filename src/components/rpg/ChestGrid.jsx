import ItemSlotCell from './ItemSlotCell';
import { useLanguage } from '../../hooks/useLanguage';

export default function ChestGrid({
  title,
  items = [],
  totalSlots = 27,
  slotIndices = null,
  mode = 'slot',
  selectedSlot = null,
  onSelectItem,
  showEmptyIndices = false,
}) {
  const { lang } = useLanguage();

  const effectiveTotal = Array.isArray(slotIndices) ? slotIndices.length : totalSlots;

  const slots = (() => {
    if (mode === 'sequential') {
      const count = Math.max(effectiveTotal, items.length);
      return Array.from({ length: count }, (_, idx) => ({
        index: idx,
        item: items[idx] || null,
      }));
    }

    const slotMap = new Map();
    for (const item of items) {
      if (item && item.slot !== undefined && item.slot !== null) {
        slotMap.set(Number(item.slot), item);
      }
    }

    const indices = Array.isArray(slotIndices)
      ? slotIndices
      : Array.from({ length: totalSlots }, (_, idx) => idx);

    return indices.map((slotIdx) => ({
      index: slotIdx,
      item: slotMap.get(slotIdx) || null,
    }));
  })();

  return (
    <div className="inline-block max-w-full border border-[#3A322A] bg-[#141210] p-2.5 sm:p-3">
      {title && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A241E] pb-1.5 font-mono text-[11px] font-bold text-stone-300">
          <span className="truncate uppercase text-amber-100">{title}</span>
          <span className="shrink-0 text-stone-400 tabular-nums">
            [{items.length}/{effectiveTotal} {lang === 'vi' ? 'Ô' : 'SLOTS'}]
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <div className="grid w-max grid-cols-9 gap-1">
          {slots.map(({ index, item }) => (
            <ItemSlotCell
              key={index}
              item={item}
              size="responsive"
              slotIndex={index}
              showSlotIndex={showEmptyIndices}
              selected={item !== null && selectedSlot === index}
              onClick={onSelectItem}
            />
          ))}
        </div>
      </div>
    </div>
  );
}