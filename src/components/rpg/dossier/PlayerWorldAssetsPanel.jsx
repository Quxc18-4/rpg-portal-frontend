import { useState } from 'react';
import ChestGrid from '../ChestGrid';
import StatusTag from '../../ui/StatusTag';

function formatRemainingDuration(ms, lang = 'vi') {
  const safeMs = Math.max(0, Number(ms) || 0);
  if (safeMs === 0) return lang === 'vi' ? 'SẴN SÀNG THU HOẠCH' : 'READY TO HARVEST';
  const totalSec = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export default function PlayerWorldAssetsPanel({
  jobsData = {},
  mountsData = {},
  cropsData = {},
  waystonesData = {},
  questsList = [],
  rewardsList = [],
  extraLoading = false,
  lang = 'vi',
}) {
  const [openMountSaddles, setOpenMountSaddles] = useState({});

  const jobsEntries = Object.entries(jobsData?.jobs || {});
  const mountsList = Array.isArray(mountsData?.mounts) ? mountsData.mounts : [];
  const cropsPlots = Array.isArray(cropsData?.plots) ? cropsData.plots : [];
  const waystonesList = Array.isArray(waystonesData?.waystones) ? waystonesData.waystones : [];

  return (
    <div className="space-y-3 border border-border-strong bg-surface p-4 font-mono text-xs">
      {/* 1. Jobs */}
      <div className="border border-border-subtle bg-canvas p-3">
        <div className="font-bold text-ink-primary">
          [JOBS // {lang === 'vi' ? 'NGHỀ NGHIỆP' : 'PROFESSIONS'}]
        </div>
        {jobsEntries.length === 0 ? (
          <div className="mt-1 text-[11px] text-ink-secondary">NONE</div>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-2 tabular-nums">
            {jobsEntries.map(([jobKey, jobVal]) => (
              <div
                key={jobKey}
                className="flex items-center justify-between border border-border-subtle bg-surface px-2.5 py-1.5"
              >
                <strong className="uppercase">{jobKey}</strong>
                <span>
                  LV.{jobVal?.level ?? 1} ({jobVal?.exp ?? 0} EXP)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Mounts + Saddlebag */}
      <div className="border border-border-subtle bg-canvas p-3">
        <div className="font-bold text-ink-primary">
          [MOUNTS // {lang === 'vi' ? 'THÚ CƯỠI & TÚI YÊN' : 'MOUNTS & SADDLEBAGS'}:{' '}
          {mountsList.length}]
        </div>
        {mountsList.length === 0 ? (
          <div className="mt-1 text-[11px] text-ink-secondary">NONE</div>
        ) : (
          <div className="mt-2 space-y-2">
            {mountsList.map((m) => {
              const saddleItems = Array.isArray(m.saddleStorage?.items)
                ? m.saddleStorage.items
                : [];
              const isOpen = Boolean(openMountSaddles[m.slot]);
              return (
                <div key={m.slot} className="border border-border-strong bg-surface p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      SLOT #{m.slot}: <strong>{m.customName || m.type}</strong> (
                      {saddleItems.length} items)
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMountSaddles((prev) => ({ ...prev, [m.slot]: !prev[m.slot] }))
                      }
                      className="border border-border-strong bg-canvas px-2 py-0.5 text-[11px] font-bold hover:bg-subheader"
                    >
                      {isOpen
                        ? lang === 'vi'
                          ? '[ĐÓNG TÚI YÊN]'
                          : '[CLOSE SADDLE]'
                        : lang === 'vi'
                        ? '[MỞ TÚI YÊN]'
                        : '[OPEN SADDLE]'}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="mt-2 overflow-x-auto border-t border-border-subtle pt-2">
                      <ChestGrid
                        items={saddleItems}
                        totalSlots={Math.max(9, saddleItems.length)}
                        mode="slot"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Crops (Từ modules/world/crop.service.js) */}
      <div className="border border-border-subtle bg-canvas p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-ink-primary">
            [CROPS // {lang === 'vi' ? 'NÔNG TRẠI' : 'FARMING PLOTS'}:{' '}
            {cropsData?.totalPlots ?? cropsPlots.length}]
          </span>
          <StatusTag
            label={`${lang === 'vi' ? 'SẴN SÀNG' : 'READY'}: ${cropsData?.readyCount ?? 0}`}
            variant={(cropsData?.readyCount ?? 0) > 0 ? 'emerald' : 'neutral'}
          />
        </div>

        {cropsPlots.length === 0 ? (
          <div className="mt-1 text-[11px] text-ink-secondary">
            [{lang === 'vi' ? 'CHƯA CÓ LUỐNG CÂY NÀO' : 'NO ACTIVE CROP PLOTS'}]
          </div>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-2 tabular-nums">
            {cropsPlots.map((plot, idx) => {
              const pct = Math.min(100, Math.max(0, Number(plot.progressPercent) || 0));
              const coord = plot.coordinates;
              return (
                <div
                  key={plot.locationKey || idx}
                  className="space-y-1.5 border border-border-strong bg-surface p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <strong className="uppercase text-ink-primary">
                      {plot.seedId || 'UNKNOWN_SEED'}
                    </strong>
                    <StatusTag
                      label={plot.isReady ? 'READY' : `${pct}%`}
                      variant={plot.isReady ? 'emerald' : 'amber'}
                    />
                  </div>

                  {/* Thanh tiến độ phẳng (không bo góc) */}
                  <div className="h-2 w-full border border-border-strong bg-canvas">
                    <div
                      className={plot.isReady ? 'h-full bg-accent-emerald' : 'h-full bg-accent-amber'}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-ink-secondary">
                    <span>
                      {lang === 'vi' ? 'Lượt thu' : 'Harvests'}:{' '}
                      <strong className="text-ink-primary">
                        {plot.harvestsLeft ?? 0}/{plot.maxHarvests ?? 1}
                      </strong>
                    </span>
                    <span>{formatRemainingDuration(plot.remainingMs, lang)}</span>
                  </div>

                  {coord && (
                    <div className="flex items-center justify-between border-t border-border-subtle pt-1 text-[10px] text-ink-secondary">
                      <span>
                        {coord.world} ({Math.round(coord.x)}, {Math.round(coord.y)},{' '}
                        {Math.round(coord.z)})
                      </span>
                      <StatusTag
                        label={coord.layer || 'SURFACE'}
                        variant={coord.layer === 'UNDERGROUND' ? 'amber' : 'neutral'}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Waystones */}
      <div className="border border-border-subtle bg-canvas p-3">
        <div className="font-bold text-ink-primary">
          [WAYSTONES // {lang === 'vi' ? 'ĐIỂM DỊCH CHUYỂN' : 'WAYSTONES'}:{' '}
          {waystonesData?.total ?? waystonesList.length}]
        </div>
        {waystonesList.length === 0 ? (
          <div className="mt-1 text-[11px] text-ink-secondary">NONE</div>
        ) : (
          <div className="mt-1.5 space-y-1 text-[11px] text-ink-secondary">
            {waystonesList.map((ws) => (
              <div key={ws.id || ws.waystoneId}>
                • <strong className="text-ink-primary">{ws.customName || ws.waystoneId}</strong>{' '}
                (LV.{ws.level ?? 1})
                {ws.coordinates
                  ? ` — ${ws.coordinates.world} (${Math.round(ws.coordinates.x)}, ${Math.round(
                      ws.coordinates.y
                    )}, ${Math.round(ws.coordinates.z)})`
                  : ' — UNPLACED'}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Quests & Rewards */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="border border-border-subtle bg-canvas p-3">
          <div className="font-bold text-ink-primary">
            [QUESTS // {lang === 'vi' ? 'NHIỆM VỤ' : 'ACTIVE QUESTS'}]
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {extraLoading
              ? '[LOADING...]'
              : `${questsList.length} ${lang === 'vi' ? 'nhiệm vụ' : 'quests'}`}
          </div>
        </div>
        <div className="border border-border-subtle bg-canvas p-3">
          <div className="font-bold text-ink-primary">
            [REWARDS // {lang === 'vi' ? 'HỘP THƯ THƯỞNG' : 'PENDING REWARDS'}]
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {extraLoading
              ? '[LOADING...]'
              : `${rewardsList.length} ${lang === 'vi' ? 'phần thưởng' : 'rewards'}`}
          </div>
        </div>
      </div>
    </div>
  );
}