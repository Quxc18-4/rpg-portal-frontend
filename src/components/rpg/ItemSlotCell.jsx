import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const SIZE_CLASSES = {
  sm: 'h-10 w-10 text-[9px] sm:h-11 sm:w-11 sm:text-[10px]',
  md: 'h-12 w-12 text-[10px] sm:h-13 sm:w-13 sm:text-[11px]',
  lg: 'h-14 w-14 text-[11px] sm:h-16 sm:w-16 sm:text-xs',
  responsive: 'h-10 w-10 text-[9px] sm:h-12 sm:w-12 sm:text-[10px] md:h-13 md:w-13 md:text-[10px]',
};

function resolveItemTier(item) {
  if (!item) {
    return {
      borderClass: 'border-[#2E2720]',
      bgClass: 'bg-[#12100E]',
      textClass: 'text-stone-300',
      badgeBg: '#3A322A',
      tierLabel: 'COMMON',
    };
  }

  const haystack = `${item.displayName || ''} ${(item.lore || []).join(' ')}`.toLowerCase();

  if (
    haystack.includes('ascended') ||
    haystack.includes('mythic') ||
    haystack.includes('thần thoại') ||
    haystack.includes('tối thượng')
  ) {
    return {
      borderClass: 'border-purple-500/80',
      bgClass: 'bg-[#1E1526]',
      textClass: 'text-purple-200',
      badgeBg: '#9333EA',
      tierLabel: 'MYTHIC',
    };
  }

  if (
    haystack.includes('legendary') ||
    haystack.includes('majestic') ||
    haystack.includes('huyền thoại') ||
    haystack.includes('hoàng kim')
  ) {
    return {
      borderClass: 'border-amber-500/85',
      bgClass: 'bg-[#231B12]',
      textClass: 'text-amber-200',
      badgeBg: '#D97706',
      tierLabel: 'LEGENDARY',
    };
  }

  if (
    haystack.includes('exceptional') ||
    haystack.includes('heroic') ||
    haystack.includes('immaculate') ||
    haystack.includes('sử thi')
  ) {
    return {
      borderClass: 'border-sky-500/80',
      bgClass: 'bg-[#131E26]',
      textClass: 'text-sky-200',
      badgeBg: '#0284C7',
      tierLabel: 'EPIC',
    };
  }

  if (
    haystack.includes('flawless') ||
    haystack.includes('glorious') ||
    haystack.includes('rare') ||
    haystack.includes('hiếm')
  ) {
    return {
      borderClass: 'border-emerald-500/80',
      bgClass: 'bg-[#12211B]',
      textClass: 'text-emerald-200',
      badgeBg: '#059669',
      tierLabel: 'RARE',
    };
  }

  return {
    borderClass: 'border-[#443B32]',
    bgClass: 'bg-[#1B1815]',
    textClass: 'text-stone-200',
    badgeBg: '#57534E',
    tierLabel: 'STANDARD',
  };
}

function extractUpgradeLevel(displayName = '') {
  const match = String(displayName).match(/\[\+(\d+)\]/);
  return match ? `+${match[1]}` : '';
}

function formatCleanSlotTitle(item) {
  if (!item) return '';
  const rawName = String(item.displayName || '').trim();
  if (rawName) {
    // Bỏ tiền tố phẩm chất dài để tên trang bị rõ ràng trong ô nhỏ
    const stripped = rawName
      .replace(/\[\+\d+\]/g, '')
      .replace(
        /^(Ascended|Mythic|Legendary|Majestic|Exceptional|Heroic|Immaculate|Flawless|Glorious)\s+/i,
        ''
      )
      .trim();
    return stripped || rawName;
  }

  return String(item.type || 'ITEM')
    .replace(/^minecraft:/i, '')
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

export default function ItemSlotCell({
  item = null,
  size = 'md',
  slotIndex = null,
  showSlotIndex = false,
  selected = false,
  onClick,
  showTooltip = true,
  className = '',
}) {
  const [hovered, setHovered] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [coords, setCoords] = useState({ left: -9999, top: -9999 });
  const tooltipRef = useRef(null);

  const hasItem = Boolean(item && (item.type || item.displayName));
  const amount = Number(item?.amount ?? 1);
  const tier = resolveItemTier(hasItem ? item : null);
  const upgradeBadge = hasItem ? extractUpgradeLevel(item.displayName) : '';
  const cleanTitle = hasItem ? formatCleanSlotTitle(item) : '';

  useLayoutEffect(() => {
    if (!hovered || !hasItem || !showTooltip || !tooltipRef.current) return;

    const rect = tooltipRef.current.getBoundingClientRect();
    const pad = 12;
    const offset = 14;

    let left = pointer.x + offset;
    if (left + rect.width > window.innerWidth - pad) {
      left = pointer.x - rect.width - offset;
    }
    left = Math.max(pad, Math.min(left, window.innerWidth - rect.width - pad));

    let top = pointer.y + offset;
    if (top + rect.height > window.innerHeight - pad) {
      top = pointer.y - rect.height - offset;
    }
    top = Math.max(pad, Math.min(top, window.innerHeight - rect.height - pad));

    setCoords({ left, top });
  }, [hovered, hasItem, showTooltip, pointer.x, pointer.y]);

  return (
    <>
      <button
        type="button"
        onClick={() => onClick?.(item, slotIndex)}
        onMouseEnter={(e) => {
          setPointer({ x: e.clientX, y: e.clientY });
          setHovered(true);
        }}
        onMouseMove={(e) => setPointer({ x: e.clientX, y: e.clientY })}
        onMouseLeave={() => setHovered(false)}
        className={`group relative flex shrink-0 select-none flex-col justify-between overflow-hidden border p-1 text-left font-mono transition-colors duration-150 ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        } ${
          hasItem
            ? `${tier.borderClass} ${tier.bgClass} cursor-pointer hover:border-amber-400 hover:bg-[#26211C]`
            : 'border-[#25201B] bg-[#110F0D] cursor-default'
        } ${selected ? 'z-10 border-2 border-amber-400 bg-[#2A231C]' : ''} ${className}`}
      >
        {hasItem ? (
          <>
            {/* Thanh chỉ báo phẩm chất ở cạnh trên */}
            <span
              style={{ backgroundColor: tier.badgeBg }}
              className="absolute top-0 right-0 left-0 h-[2px]"
            />

            {upgradeBadge && (
              <span className="self-end bg-[#12100E]/90 px-1 text-[8px] font-extrabold leading-tight text-amber-400 tabular-nums">
                {upgradeBadge}
              </span>
            )}

            <span
              className={`my-auto line-clamp-2 w-full break-words font-sans text-[9px] font-semibold leading-tight sm:text-[10px] ${tier.textClass}`}
            >
              {cleanTitle}
            </span>

            {amount > 1 && (
              <span className="self-end bg-[#12100E]/90 px-1 text-[9px] font-bold leading-none text-amber-100 tabular-nums">
                x{amount}
              </span>
            )}
          </>
        ) : (
          showSlotIndex &&
          slotIndex !== null && (
            <span className="m-auto text-[9px] font-semibold text-stone-600">{slotIndex}</span>
          )
        )}
      </button>

      {hovered &&
        hasItem &&
        showTooltip &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
            className="pointer-events-none fixed z-[9999] max-h-[82vh] w-72 max-w-[90vw] overflow-y-auto border-2 border-amber-600/80 bg-[#12100E] p-3 font-mono text-xs text-stone-100 sm:w-80"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#2E2720] pb-2">
              <div className={`font-sans text-sm font-bold ${tier.textClass}`}>
                {item.displayName || cleanTitle}{' '}
                {amount > 1 && <span className="font-mono text-xs text-amber-400">x{amount}</span>}
              </div>
              <span
                style={{ backgroundColor: tier.badgeBg }}
                className="shrink-0 px-1.5 py-0.5 text-[9px] font-extrabold text-white"
              >
                {tier.tierLabel}
              </span>
            </div>

            {item.type && (
              <div className="mt-1.5 text-[10px] uppercase text-stone-400">
                CODE: <span className="text-emerald-400">{item.type}</span>
              </div>
            )}

            {Array.isArray(item.lore) && item.lore.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-[#2E2720] pt-2 text-[11px] leading-relaxed text-stone-300">
                {item.lore.map((line, idx) =>
                  !line || line.trim() === '' ? (
                    <div key={idx} className="h-1.5" />
                  ) : (
                    <div key={idx}>{line}</div>
                  )
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}