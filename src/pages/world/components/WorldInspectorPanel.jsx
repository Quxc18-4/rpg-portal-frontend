import { useState } from 'react';
import StatusTag from '../../../components/ui/StatusTag';
import { formatDateTime } from '../../../utils/date.util';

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

export default function WorldInspectorPanel({ entity, onClear, lang = 'vi' }) {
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

  if (!entity) {
    return (
      <div className="flex h-full flex-col justify-between border-2 border-border-strong bg-surface p-4 font-mono text-xs">
        <div className="space-y-3">
          <div className="border-b border-border-strong pb-2 font-bold uppercase text-ink-primary">
            [TARGET INSPECTOR // {lang === 'vi' ? 'THÔNG TIN ĐIỂM' : 'ENTITY INTEL'}]
          </div>
          <p className="font-sans text-xs leading-relaxed text-ink-secondary">
            {lang === 'vi'
              ? 'Bấm trực tiếp vào một vùng tròn hoặc điểm đánh dấu trên bản đồ radar bên trái (hoặc bấm nút [BẢN ĐỒ] trong bảng danh sách) để xem tọa độ và trạng thái hoạt động.'
              : 'Click any circle or pin on the radar map (or [MAP] in the tables below) to inspect coordinates and live state.'}
          </p>
        </div>

        <div className="mt-4 space-y-2 border-t border-border-subtle pt-3 text-[11px] text-ink-secondary">
          <div className="font-bold text-ink-primary">
            [{lang === 'vi' ? 'QUY TẮC THẾ GIỚI' : 'WORLD MECHANICS'}]
          </div>
          <div>
            • <strong>Zone Stage 1 → 4:</strong>{' '}
            {lang === 'vi'
              ? 'Tự hồi phục quân số tới 100. Stage 4 mỗi 2 giờ hồi 1 chi nhỏ = sl tồn / 2. Bị tiêu diệt sẽ thành DEAD_ZONE trong 15 phút.'
              : 'Regenerates up to 100 mobs. Stage 4 restores sub-species every 2h. Becomes DEAD_ZONE for 15m when cleared.'}
          </div>
          <div>
            • <strong>Den / Rift:</strong>{' '}
            {lang === 'vi'
              ? 'IDLE khi chưa có người tiếp cận, ACTIVE khi kích hoạt wave và tự biến mất sau khi hoàn tất hoặc hết hạn.'
              : 'IDLE until approached, ACTIVE during wave event, and despawns upon completion or timeout.'}
          </div>
        </div>
      </div>
    );
  }

  const coords = entity.coordinates;

  return (
    <div className="flex h-full flex-col justify-between border-2 border-border-strong bg-surface p-4 font-mono text-xs tabular-nums">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-border-strong pb-2">
          <StatusTag
            label={entity.kind}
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
          <button
            type="button"
            onClick={onClear}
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
          <div className="border border-border-strong bg-canvas p-3">
            <div className="text-[10px] text-ink-secondary">
              {lang === 'vi' ? 'TỌA ĐỘ THẾ GIỚI' : 'WORLD COORDINATES'} ({entity.world || coords.world})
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
                {copied ? '[COPIED]' : '[COPY XYZ]'}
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

        {/* Chi tiết riêng từng loại thực thể */}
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
              <span className="text-ink-secondary">{lang === 'vi' ? 'Loại / Cấp bậc:' : 'Type / Tier:'}</span>
              <StatusTag
                label={`${entity.isRift ? 'RIFT' : 'DEN'} // ${entity.tier}`}
                variant="amber"
              />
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
              <span className="text-ink-secondary">{lang === 'vi' ? 'Quyền hiển thị:' : 'Access:'}</span>
              <StatusTag label={entity.accessLevel} variant="emerald" />
            </div>
            {entity.taxStatus?.expiryTime > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">{lang === 'vi' ? 'Hạn thuế:' : 'Tax Expires:'}</span>
                <span>{formatDateTime(entity.taxStatus.expiryTime, lang)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}