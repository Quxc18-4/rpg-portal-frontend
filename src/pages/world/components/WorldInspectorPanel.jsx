import { useState } from 'react';
import StatusTag from '../../../components/ui/StatusTag';
import { formatDateTime } from '../../../utils/date.util';

const PRIORITY_RANK = {
  SAFEZONE: 1,
  WAYSTONE: 2,
  DEN: 3,
  ZONE: 4,
};

function getEffectiveRadius(item, kind) {
  if (kind === 'SAFEZONE') return Number(item.radius || 50);
  if (kind === 'WAYSTONE') return Number(item.radius || 50);
  if (kind === 'DEN') return 150;
  return Number(item.radius || 100);
}

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export default function WorldInspectorPanel({
  entity,
  allTerritories = [],
  onClose,
  lang = 'vi',
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCoords = async (coords) => {
    if (!coords) return;
    try {
      await navigator.clipboard.writeText(
        `${Math.round(coords.x)} ${Math.round(coords.y)} ${Math.round(coords.z)}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  if (!entity) return null;

  const coords = entity.coordinates;
  const selfRank = PRIORITY_RANK[entity.kind] || 4;
  const selfRadius = getEffectiveRadius(entity, entity.kind);
  const selfWorld = entity.world || coords?.world || 'world';

  // Tính toán giao cắt lãnh thổ theo thứ bậc Safezone -> Waystone -> Den/Rift -> Zone
  const overriddenBy = [];
  const suppressing = [];

  if (coords) {
    for (const other of allTerritories) {
      if (other.id === entity.id && other.kind === entity.kind) continue;
      if (!other.coordinates) continue;
      const otherWorld = other.world || other.coordinates.world || 'world';
      if (otherWorld !== selfWorld) continue;

      const otherRadius = getEffectiveRadius(other, other.kind);
      const dist = Math.hypot(
        coords.x - other.coordinates.x,
        coords.z - other.coordinates.z
      );
      const overlapBlocks = Math.round(selfRadius + otherRadius - dist);
      if (overlapBlocks <= 0) continue;

      const otherRank = PRIORITY_RANK[other.kind] || 4;
      const label =
        other.displayName || other.customName || other.mobType || other.waystoneId || other.id;

      if (otherRank < selfRank) {
        overriddenBy.push({ kind: other.kind, label, overlapBlocks });
      } else if (otherRank > selfRank) {
        suppressing.push({ kind: other.kind, label, overlapBlocks });
      }
    }
  }

  const isUnderground =
    entity.layer === 'UNDERGROUND' || Boolean(entity.isRift) || (coords?.y ?? 64) < 50;

  return (
    <div className="border-2 border-border-strong bg-surface/95 p-4 font-mono text-xs shadow-lg backdrop-blur-xs tabular-nums">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-border-strong pb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusTag
              label={
                entity.kind === 'DEN'
                  ? entity.isRift
                    ? 'RIFT // CAVE'
                    : 'DEN // SURFACE'
                  : entity.kind
              }
              variant={
                entity.kind === 'SAFEZONE'
                  ? 'emerald'
                  : entity.kind === 'DEN'
                  ? 'amber'
                  : entity.kind === 'ZONE'
                  ? 'crimson'
                  : 'neutral'
              }
            />
            {coords && (
              <StatusTag
                label={isUnderground ? 'Y < 50 (CAVE)' : 'Y >= 50 (SURFACE)'}
                variant="neutral"
              />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-border-strong bg-canvas px-2 py-0.5 text-[10px] font-bold hover:bg-subheader"
          >
            [X]
          </button>
        </div>

        <div>
          <h3 className="font-sans text-base font-bold text-ink-primary">
            {entity.displayName || entity.customName || entity.mobType || entity.id}
          </h3>
          {entity.familyName && (
            <div className="mt-0.5 text-[11px] text-ink-secondary">
              {lang === 'vi' ? 'Họ quái vật:' : 'Monster Family:'}{' '}
              <strong className="text-ink-primary">{entity.familyName}</strong>
            </div>
          )}
        </div>

        {/* Tọa độ & nút copy */}
        {coords ? (
          <div className="border border-border-strong bg-canvas p-2.5">
            <div className="text-[10px] text-ink-secondary">
              {lang === 'vi' ? 'TỌA ĐỘ THẾ GIỚI' : 'COORDINATES'} ({selfWorld})
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <strong className="text-sm text-accent-emerald">
                X: {Math.round(coords.x)} | Y: {Math.round(coords.y)} | Z: {Math.round(coords.z)}
              </strong>
              <button
                type="button"
                onClick={() => handleCopyCoords(coords)}
                className="border border-border-strong bg-surface px-2 py-0.5 text-[10px] font-bold hover:bg-subheader"
              >
                {copied ? '[COPIED]' : '[COPY]'}
              </button>
            </div>
          </div>
        ) : (
          <div className="border border-border-subtle bg-canvas p-2.5 text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? 'Tọa độ được ẩn theo quyền riêng tư Waystone.'
              : 'Coordinates restricted by Waystone privacy settings.'}
          </div>
        )}

        {/* Chi tiết từng loại thực thể */}
        {entity.kind === 'ZONE' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Trạng thái:' : 'State:'}</span>
              <StatusTag
                label={`${entity.state} // STAGE ${entity.growthStage}`}
                variant={entity.state === 'DEAD_ZONE' ? 'neutral' : 'crimson'}
              />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Cấp độ / Bán kính:' : 'Level / Radius:'}</span>
              <strong>
                Lv.{entity.level} • {entity.radius} blocks
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Cách thành chính:' : 'From Main City:'}</span>
              <strong>{entity.distanceFromMainCity} blocks</strong>
            </div>
            {entity.state === 'DEAD_ZONE' ? (
              <div className="border border-border-strong bg-canvas p-2 text-[11px] text-ink-secondary">
                {lang === 'vi' ? 'Tan biến hoàn toàn sau:' : 'Despawns in:'}{' '}
                <strong className="text-ink-primary">
                  {formatCountdown(entity.deadRemainingMs)}
                </strong>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-ink-secondary">
                    {lang === 'vi' ? 'Tiến độ tiêu diệt:' : 'Clear Progress:'}
                  </span>
                  <strong>
                    {entity.progress?.killed ?? 0} / {entity.progress?.objective ?? 100}
                  </strong>
                </div>
                <div className="h-2.5 w-full border border-border-strong bg-canvas">
                  <div
                    className="h-full bg-accent-crimson"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((entity.progress?.killed ?? 0) /
                            Math.max(1, entity.progress?.objective ?? 100)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {entity.kind === 'DEN' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Cấp bậc / Bán kính:' : 'Tier / Aura:'}</span>
              <strong>{entity.tier} • 150 blocks</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Trạng thái:' : 'State:'}</span>
              <strong>{entity.state}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Quái chủ đạo / Cấp:' : 'Mob / Level:'}</span>
              <strong>
                {entity.mobType || 'Unknown'} (Lv.{entity.level})
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Thời gian còn lại:' : 'Time Remaining:'}</span>
              <strong className="text-accent-amber">
                {formatCountdown(entity.remainingMs)}
              </strong>
            </div>
          </div>
        )}

        {entity.kind === 'SAFEZONE' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Phân loại:' : 'Category:'}</span>
              <StatusTag
                label={entity.isOutpost ? 'OUTPOST' : 'MAIN CITY'}
                variant="emerald"
              />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Bán kính bảo vệ:' : 'Protection Radius:'}</span>
              <strong>{entity.radius} blocks</strong>
            </div>
            <div className="text-[11px] text-ink-secondary">
              {lang === 'vi'
                ? 'Chặn hoàn toàn xây dựng (trừ Admin) và triệt tiêu quái/Zone/Den.'
                : 'Blocks all building (except Admin) and prevents mob/Zone/Den spawns.'}
            </div>
          </div>
        )}

        {entity.kind === 'WAYSTONE' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Chủ sở hữu:' : 'Owner:'}</span>
              <strong>{entity.ownerName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Phí dịch chuyển:' : 'Visit Fee:'}</span>
              <strong className="text-accent-emerald">{entity.visitFee?.formatted}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Bảo vệ lãnh thổ:' : 'Protection:'}</span>
              <strong>
                {entity.blockProtection?.current
                  ? lang === 'vi'
                    ? 'Chặn quái + Khóa Block'
                    : 'Anti-Spawn + Block Lock'
                  : lang === 'vi'
                  ? 'Chặn quái spawn'
                  : 'Anti-Spawn Only'}
              </strong>
            </div>
            {entity.taxStatus?.expiryTime > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">{lang === 'vi' ? 'Hạn thuế:' : 'Tax Expires:'}</span>
                <span>{formatDateTime(entity.taxStatus.expiryTime, lang)}</span>
              </div>
            )}
          </div>
        )}

        {/* Thông tin giao cắt & ghi đè lãnh thổ */}
        {overriddenBy.length > 0 && (
          <div className="space-y-1 border-2 border-accent-crimson bg-canvas p-2.5 text-[11px]">
            <div className="font-bold text-accent-crimson">
              {lang === 'vi'
                ? '[BỊ GHI ĐÈ // CHẶN SPAWN QUÁI]:'
                : '[OVERRIDDEN // SPAWN SUPPRESSED]:'}
            </div>
            {overriddenBy.map((item, idx) => (
              <div key={idx} className="text-ink-primary">
                • [{item.kind}] <strong>{item.label}</strong> (lấn {item.overlapBlocks}m)
              </div>
            ))}
          </div>
        )}

        {suppressing.length > 0 && (
          <div className="space-y-1 border border-accent-emerald bg-canvas p-2.5 text-[11px]">
            <div className="font-bold text-accent-emerald">
              {lang === 'vi'
                ? '[ĐANG ÁP CHẾ / GHI ĐÈ LÊN]:'
                : '[SUPPRESSING LOWER TERRITORIES]:'}
            </div>
            {suppressing.map((item, idx) => (
              <div key={idx} className="text-ink-primary">
                • [{item.kind}] <strong>{item.label}</strong> (lấn {item.overlapBlocks}m)
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}