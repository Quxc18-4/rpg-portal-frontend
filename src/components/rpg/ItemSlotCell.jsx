import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const SIZE_CLASSES = {
  sm: 'h-10 w-10 text-[10px]',
  md: 'h-12 w-12 text-[11px]',
  lg: 'h-14 w-14 text-xs',
};

function abbreviateMaterial(type) {
  const clean = String(type || '')
    .replace(/^minecraft:/i, '')
    .trim();
  if (!clean) return '';
  const parts = clean.split('_').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].slice(0, 3)}.${parts[1].slice(0, 3)}`.toUpperCase();
  }
  return clean.slice(0, 7).toUpperCase();
}

export default function ItemSlotCell({
  item = null,
  size = 'md',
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
  const shortCode = hasItem ? abbreviateMaterial(item.type || item.displayName) : '';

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

  const handleMouseMove = (e) => {
    setPointer({ x: e.clientX, y: e.clientY });
  };

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={(e) => {
          setPointer({ x: e.clientX, y: e.clientY });
          setHovered(true);
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(false)}
        className={`relative flex shrink-0 select-none flex-col items-center justify-center border border-[#373737] bg-[#8B8B8B] font-mono shadow-[inset_2px_2px_0_#373737,inset_-2px_-2px_0_#FFFFFF] ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        } ${hasItem ? 'cursor-pointer hover:brightness-110' : 'cursor-default'} ${className}`}
      >
        {hasItem && (
          <>
            <span className="max-w-full truncate px-0.5 font-bold leading-none text-white drop-shadow-[1px_1px_0_#000]">
              {shortCode}
            </span>
            {amount > 1 && (
              <span className="absolute bottom-0.5 right-1 text-[10px] font-bold leading-none text-white drop-shadow-[1px_1px_0_#000]">
                {amount}
              </span>
            )}
          </>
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
            className="pointer-events-none fixed z-[9999] max-h-[82vh] w-80 overflow-y-auto border-2 border-mc-tooltip-border bg-mc-tooltip-bg p-3 font-mono text-xs text-white shadow-2xl"
          >
            <div className="font-bold text-[#55FFFF]">
              {item.displayName || item.type} {amount > 1 ? `x${amount}` : ''}
            </div>
            {item.type && (
              <div className="mt-0.5 text-[10px] text-[#55FF55]">ID: {item.type}</div>
            )}
            {Array.isArray(item.lore) && item.lore.length > 0 && (
              <div className="mt-2 space-y-0.5 border-t border-white/15 pt-1.5 text-[11px] leading-snug text-[#AAAAAA]">
                {item.lore.map((line, idx) => (
                  <div key={idx}>{line || '\u00A0'}</div>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}