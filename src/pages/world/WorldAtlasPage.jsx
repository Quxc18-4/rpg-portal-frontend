import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { worldApi } from '../../api/services/world.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import DataTable from '../../components/ui/DataTable';
import StatusTag from '../../components/ui/StatusTag';
import WorldRadarCanvas from './components/WorldRadarCanvas';
import WorldInspectorPanel from './components/WorldInspectorPanel';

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

export default function WorldAtlasPage() {
  const { lang } = useLanguage();

  const [selectedWorld, setSelectedWorld] = useState('world');
  const [layerFilter, setLayerFilter] = useState('ALL'); // 'ALL' | 'SURFACE' | 'UNDERGROUND'
  const [showLayers, setShowLayers] = useState({
    safezones: true,
    zones: true,
    dens: true,
    waystones: true,
  });
  const [activeTab, setActiveTab] = useState('ZONES');
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Phím ESC để thoát chế độ bản đồ toàn màn hình
  useEffect(() => {
    if (!isFullscreen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const {
    data: safezonesData,
    loading: safezonesLoading,
    reload: reloadSafezones,
  } = useAsyncData(() => worldApi.getSafezones(), []);

  const {
    data: zonesData,
    loading: zonesLoading,
    reload: reloadZones,
  } = useAsyncData(() => worldApi.getZones(), []);

  const {
    data: densData,
    loading: densLoading,
    reload: reloadDens,
  } = useAsyncData(() => worldApi.getDens(), []);

  const {
    data: ecosystemsData,
    loading: ecosystemsLoading,
    reload: reloadEcosystems,
  } = useAsyncData(() => worldApi.getEcosystems(), []);

  const {
    data: waystonesData,
    loading: waystonesLoading,
    reload: reloadWaystones,
  } = useAsyncData(() => worldApi.getWaystones(), []);

  const allSafezones = Array.isArray(safezonesData?.safezones) ? safezonesData.safezones : [];
  const allZones = Array.isArray(zonesData?.zones) ? zonesData.zones : [];
  const allDens = Array.isArray(densData?.dens) ? densData.dens : [];
  const allEcosystems = Array.isArray(ecosystemsData?.ecosystems)
    ? ecosystemsData.ecosystems
    : [];
  const allWaystones = Array.isArray(waystonesData) ? waystonesData : [];

  const isVipIntelUnlocked = Boolean(zonesData?.isVipIntelUnlocked);
  const hiddenLowStageCount = Number(zonesData?.hiddenLowStageCount || 0);

  const worldOptions = Array.from(
    new Set([
      'world',
      ...allSafezones.map((s) => s.world).filter(Boolean),
      ...allZones.map((z) => z.world).filter(Boolean),
      ...allDens.map((d) => d.world).filter(Boolean),
    ])
  );

  const matchesLayer = (layer) => layerFilter === 'ALL' || layer === layerFilter;

  const filteredSafezones = allSafezones.filter((sz) => sz.world === selectedWorld);

  const filteredZones = allZones.filter(
    (z) => z.world === selectedWorld && matchesLayer(z.layer)
  );

  const filteredDens = allDens.filter((d) => {
    if (d.world !== selectedWorld) return false;
    const denLayer = d.isRift || (d.coordinates?.y ?? 64) < 50 ? 'UNDERGROUND' : 'SURFACE';
    return matchesLayer(denLayer);
  });

  const filteredWaystones = allWaystones.filter((ws) => {
    if (!ws.coordinates) return true;
    if (ws.coordinates.world !== selectedWorld) return false;
    return matchesLayer(ws.coordinates.layer);
  });

  // Gom toàn bộ thực thể đang hiển thị để tính giao cắt lãnh thổ trong Inspector
  const allTerritoriesForInspector = [
    ...filteredSafezones.map((s) => ({ ...s, kind: 'SAFEZONE' })),
    ...filteredWaystones.map((w) => ({ ...w, kind: 'WAYSTONE' })),
    ...filteredDens.map((d) => ({ ...d, kind: 'DEN' })),
    ...filteredZones.map((z) => ({ ...z, kind: 'ZONE' })),
  ];

  const handleLocateOnMap = (entity, kind) => {
    const coords = entity.coordinates;
    const targetWorld = entity.world || coords?.world;
    if (targetWorld && targetWorld !== selectedWorld) {
      setSelectedWorld(targetWorld);
    }
    setLayerFilter('ALL');
    setSelectedEntity({ ...entity, kind });
    if (coords) {
      setFocusTarget({ x: coords.x, z: coords.z, ts: Date.now() });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSyncAll = () => {
    reloadSafezones();
    reloadZones();
    reloadDens();
    reloadEcosystems();
    reloadWaystones();
  };

  const zoneColumns = [
    {
      key: 'name',
      header: lang === 'vi' ? 'VÙNG QUÁI // HỌ QUÁI' : 'ZONE // MONSTER FAMILY',
      render: (row) => {
        const isCave = row.layer === 'UNDERGROUND';
        return (
          <div className="space-y-0.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusTag
                label={isCave ? 'CAVE (Y<50)' : 'SURFACE'}
                variant={isCave ? 'neutral' : 'crimson'}
              />
              <span className="font-sans text-sm font-bold text-ink-primary">
                {row.displayName}
              </span>
              {row.vipExclusive && <StatusTag label="VIP INTEL" variant="amber" />}
              {row.hasActiveBoss && <StatusTag label="BOSS ACTIVE" variant="crimson" />}
            </div>
            <div className="text-[11px] text-ink-secondary">
              {row.familyName || row.configId}
            </div>
          </div>
        );
      },
    },
    {
      key: 'level',
      header: lang === 'vi' ? 'CẤP ĐỘ // BÁN KÍNH' : 'LEVEL // RADIUS',
      render: (row) => (
        <div className="font-mono text-xs tabular-nums">
          <div className="font-bold text-ink-primary">Lv.{row.level}</div>
          <div className="text-[11px] text-ink-secondary">
            R={row.radius}m • {row.distanceFromMainCity}m
          </div>
        </div>
      ),
    },
    {
      key: 'stage',
      header: lang === 'vi' ? 'GIAI ĐOẠN // TIẾN ĐỘ' : 'STAGE // PROGRESS',
      render: (row) => {
        const isDead = row.state === 'DEAD_ZONE';
        return (
          <div className="space-y-1 font-mono text-xs tabular-nums">
            <StatusTag
              label={isDead ? 'DEAD_ZONE (15m)' : `${row.state} // STAGE ${row.growthStage}`}
              variant={isDead ? 'neutral' : row.growthStage >= 4 ? 'crimson' : 'amber'}
            />
            <div className="text-[11px] text-ink-secondary">
              {isDead
                ? `${lang === 'vi' ? 'Còn lại:' : 'Despawns:'} ${formatCountdown(
                    row.deadRemainingMs
                  )}`
                : `${row.progress?.killed ?? 0} / ${row.progress?.objective ?? 100}`}
            </div>
          </div>
        );
      },
    },
    {
      key: 'coords',
      header: lang === 'vi' ? 'TỌA ĐỘ' : 'COORDINATES',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">
          {Math.round(row.coordinates.x)}, {Math.round(row.coordinates.y)},{' '}
          {Math.round(row.coordinates.z)}
        </span>
      ),
    },
    {
      key: 'action',
      align: 'right',
      header: 'RADAR',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleLocateOnMap(row, 'ZONE')}
          className="border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold hover:bg-subheader"
        >
          [{lang === 'vi' ? 'BẢN ĐỒ' : 'MAP'}]
        </button>
      ),
    },
  ];

  const denColumns = [
    {
      key: 'mobType',
      header: lang === 'vi' ? 'Ổ QUÁI / RÃNH NỨT' : 'DEN / RIFT',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-xs">
          <div className="flex items-center gap-1.5">
            <StatusTag
              label={row.isRift ? 'RIFT (CAVE)' : 'DEN (SURFACE)'}
              variant={row.isRift ? 'crimson' : 'amber'}
            />
            <span className="font-sans text-sm font-bold text-ink-primary">
              {row.mobType || 'Unknown'}
            </span>
          </div>
          <div className="text-[11px] text-ink-secondary">
            Tier: {row.tier} • Lv.{row.level} • Aura 150m
          </div>
        </div>
      ),
    },
    {
      key: 'state',
      header: lang === 'vi' ? 'TRẠNG THÁI // HẾT HẠN' : 'STATE // EXPIRES',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-xs tabular-nums">
          <StatusTag
            label={row.state}
            variant={row.state === 'ACTIVE' ? 'crimson' : 'neutral'}
          />
          <div className="text-[11px] text-accent-amber">
            {formatCountdown(row.remainingMs)}
          </div>
        </div>
      ),
    },
    {
      key: 'coords',
      header: lang === 'vi' ? 'TỌA ĐỘ // KHOẢNG CÁCH' : 'COORDINATES // DIST',
      render: (row) => (
        <div className="font-mono text-xs tabular-nums">
          <div className="font-bold text-ink-primary">
            {Math.round(row.coordinates.x)}, {Math.round(row.coordinates.y)},{' '}
            {Math.round(row.coordinates.z)}
          </div>
          <div className="text-[11px] text-ink-secondary">
            {row.distanceFromMainCity} blocks
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      align: 'right',
      header: 'RADAR',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleLocateOnMap(row, 'DEN')}
          className="border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold hover:bg-subheader"
        >
          [{lang === 'vi' ? 'BẢN ĐỒ' : 'MAP'}]
        </button>
      ),
    },
  ];

  const waystoneColumns = [
    {
      key: 'name',
      header: lang === 'vi' ? 'TRỤ DỊCH CHUYỂN // CHỦ SỞ HỮU' : 'WAYSTONE // OWNER',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-sans text-sm font-bold text-ink-primary">
            {row.customName || row.waystoneId}
          </div>
          <div className="text-[11px] text-ink-secondary">
            Owner: <strong>{row.ownerName}</strong> • Lv.{row.level}
          </div>
        </div>
      ),
    },
    {
      key: 'fee',
      header: lang === 'vi' ? 'PHÍ DỊCH CHUYỂN' : 'VISIT FEE',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-accent-emerald tabular-nums">
          {row.visitFee?.formatted || '0 Đồng'}
        </span>
      ),
    },
    {
      key: 'coords',
      header: lang === 'vi' ? 'TỌA ĐỘ // QUYỀN TRUY CẬP' : 'COORDINATES // ACCESS',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-xs tabular-nums">
          <StatusTag
            label={row.accessLevel}
            variant={row.accessLevel === 'PUBLIC' ? 'neutral' : 'emerald'}
          />
          {row.coordinates ? (
            <div className="font-bold text-ink-primary">
              [{row.coordinates.world}] {row.coordinates.x}, {row.coordinates.y},{' '}
              {row.coordinates.z}
            </div>
          ) : (
            <div className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? '[ẨN TỌA ĐỘ CÔNG KHAI]' : '[COORDINATES HIDDEN]'}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      align: 'right',
      header: 'RADAR',
      render: (row) =>
        row.coordinates ? (
          <button
            type="button"
            onClick={() => handleLocateOnMap(row, 'WAYSTONE')}
            className="border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold hover:bg-subheader"
          >
            [{lang === 'vi' ? 'BẢN ĐỒ' : 'MAP'}]
          </button>
        ) : (
          <span className="font-mono text-[10px] text-ink-secondary">—</span>
        ),
    },
  ];

  const safezoneColumns = [
    {
      key: 'name',
      header: lang === 'vi' ? 'KHU AN TOÀN' : 'SAFEZONE',
      render: (row) => (
        <div className="flex items-center gap-2 font-mono text-xs">
          <StatusTag
            label={row.isOutpost ? 'OUTPOST' : 'MAIN CITY'}
            variant="emerald"
          />
          <span className="font-sans text-sm font-bold text-ink-primary">{row.displayName}</span>
        </div>
      ),
    },
    {
      key: 'radius',
      header: lang === 'vi' ? 'BÁN KÍNH BẢO VỆ' : 'RADIUS',
      render: (row) => (
        <span className="font-mono text-xs font-bold tabular-nums">{row.radius} blocks</span>
      ),
    },
    {
      key: 'coords',
      header: lang === 'vi' ? 'TỌA ĐỘ' : 'COORDINATES',
      render: (row) => (
        <span className="font-mono text-xs font-bold tabular-nums">
          {Math.round(row.coordinates.x)}, {Math.round(row.coordinates.y)},{' '}
          {Math.round(row.coordinates.z)}
        </span>
      ),
    },
    {
      key: 'action',
      align: 'right',
      header: 'RADAR',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleLocateOnMap(row, 'SAFEZONE')}
          className="border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold hover:bg-subheader"
        >
          [{lang === 'vi' ? 'BẢN ĐỒ' : 'MAP'}]
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-accent-emerald">
            <span>[WORLD ATLAS // TACTICAL RADAR &amp; ECOSYSTEMS]</span>
            {isVipIntelUnlocked ? (
              <StatusTag label="VIP INTEL: STAGE 1-4" variant="amber" />
            ) : (
              <StatusTag label="STANDARD INTEL: STAGE 3-4" variant="neutral" />
            )}
          </div>
          <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
            {lang === 'vi'
              ? 'BẢN ĐỒ CHIẾN THUẬT & HỆ SINH THÁI THẾ GIỚI'
              : 'WORLD TACTICAL ATLAS & ECOSYSTEMS'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {/* Chọn chiều không gian */}
          <select
            value={selectedWorld}
            onChange={(e) => setSelectedWorld(e.target.value)}
            className="border border-border-strong bg-canvas px-2.5 py-1.5 font-bold text-ink-primary"
          >
            {worldOptions.map((w) => (
              <option key={w} value={w}>
                WORLD: {w}
              </option>
            ))}
          </select>

          {/* Chọn tầng độ cao */}
          <div className="flex border border-border-strong bg-canvas">
            {[
              { key: 'ALL', label: lang === 'vi' ? 'TẤT CẢ TẦNG' : 'ALL LAYERS' },
              { key: 'SURFACE', label: 'SURFACE (Y>=50)' },
              { key: 'UNDERGROUND', label: 'CAVE / RIFT (Y<50)' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setLayerFilter(item.key)}
                className={`px-2.5 py-1.5 text-[11px] font-bold ${
                  layerFilter === item.key
                    ? 'bg-ink-primary text-white'
                    : 'text-ink-primary hover:bg-subheader'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSyncAll}
            className="border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white hover:bg-accent-emerald"
          >
            [{lang === 'vi' ? 'ĐỒNG BỘ' : 'SYNC'}]
          </button>
        </div>
      </div>

      {/* Thông báo VIP Intel nếu tài khoản thường có Zone Stage 1-2 đang ẩn */}
      {!isVipIntelUnlocked && hiddenLowStageCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-accent-amber bg-surface px-4 py-2.5 font-mono text-xs">
          <span className="text-ink-primary">
            <strong className="text-accent-amber">[VIP INTEL]:</strong>{' '}
            {lang === 'vi'
              ? `Hiện có ${hiddenLowStageCount} Vùng quái sơ cấp (Stage 1 – 2) đang ẩn với tài khoản thường. Nâng cấp VIP để mở khóa toàn bộ dữ liệu định vị.`
              : `${hiddenLowStageCount} early-stage Zones (Stage 1–2) are hidden for standard accounts. Upgrade to VIP to unlock full radar intel.`}
          </span>
          <Link
            to="/shop"
            className="border border-border-strong bg-accent-amber px-3 py-1 font-bold text-white hover:bg-ink-primary"
          >
            [{lang === 'vi' ? 'MỞ KHÓA VIP' : 'UNLOCK VIP'}]
          </Link>
        </div>
      )}

      {/* Khối Bản đồ Radar Full-Width (hỗ trợ mở rộng toàn màn hình) */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col bg-canvas p-3'
            : 'space-y-2'
        }
      >
        {/* Bộ công tắc lớp hiển thị trên Radar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-4 py-2 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-ink-primary">
              [{lang === 'vi' ? 'LỚP HIỂN THỊ RADAR' : 'RADAR LAYERS'}]:
            </span>
            {[
              { key: 'safezones', label: `SAFEZONES (${filteredSafezones.length})` },
              { key: 'zones', label: `ZONES (${filteredZones.length})` },
              { key: 'dens', label: `DENS & RIFTS (${filteredDens.length})` },
              {
                key: 'waystones',
                label: `WAYSTONES (${filteredWaystones.filter((w) => w.coordinates).length})`,
              },
            ].map((toggle) => (
              <label
                key={toggle.key}
                className="flex cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-2.5 py-1 font-bold"
              >
                <input
                  type="checkbox"
                  checked={showLayers[toggle.key]}
                  onChange={(e) =>
                    setShowLayers((prev) => ({ ...prev, [toggle.key]: e.target.checked }))
                  }
                />
                <span>{toggle.label}</span>
              </label>
            ))}
          </div>

          <span className="text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? 'Bấm vào điểm/vòng tròn bất kỳ trên bản đồ để soi chi tiết'
              : 'Click any marker or territory circle to inspect'}
          </span>
        </div>

        {/* Bản đồ Radar + Thẻ Inspector nổi bên phải */}
        <div className="relative">
          <WorldRadarCanvas
            safezones={showLayers.safezones ? filteredSafezones : []}
            zones={showLayers.zones ? filteredZones : []}
            dens={showLayers.dens ? filteredDens : []}
            waystones={showLayers.waystones ? filteredWaystones : []}
            selectedEntity={selectedEntity}
            onSelectEntity={setSelectedEntity}
            focusTarget={focusTarget}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((v) => !v)}
            lang={lang}
          />

          {selectedEntity && (
            <div className="mt-3 lg:absolute lg:top-24 lg:right-3 lg:mt-0 lg:w-88 lg:max-h-[calc(100%-115px)] lg:overflow-y-auto">
              <WorldInspectorPanel
                entity={selectedEntity}
                allTerritories={allTerritoriesForInspector}
                onClose={() => setSelectedEntity(null)}
                lang={lang}
              />
            </div>
          )}
        </div>
      </div>

      {/* Thanh chuyển tab danh mục dữ liệu bên dưới */}
      <div className="flex flex-wrap gap-1 border-b-2 border-border-strong pt-2 font-mono text-xs">
        {[
          {
            key: 'ZONES',
            label: `${lang === 'vi' ? 'VÙNG QUÁI (ZONES)' : 'ZONES'} (${filteredZones.length})`,
          },
          {
            key: 'DENS',
            label: `${lang === 'vi' ? 'Ổ QUÁI & RÃNH NỨT' : 'DENS & RIFTS'} (${
              filteredDens.length
            })`,
          },
          {
            key: 'ECOSYSTEMS',
            label: `${lang === 'vi' ? 'HỆ SINH THÁI HỌ QUÁI' : 'MONSTER ECOSYSTEMS'} (${
              allEcosystems.length
            })`,
          },
          {
            key: 'WAYSTONES',
            label: `${lang === 'vi' ? 'TRỤ WAYSTONE' : 'WAYSTONES'} (${allWaystones.length})`,
          },
          {
            key: 'SAFEZONES',
            label: `${lang === 'vi' ? 'KHU AN TOÀN' : 'SAFEZONES'} (${filteredSafezones.length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`border-x border-t border-border-strong px-3.5 py-2 font-bold ${
              activeTab === tab.key
                ? 'bg-ink-primary text-white'
                : 'bg-surface text-ink-primary hover:bg-subheader'
            }`}
          >
            [{tab.label}]
          </button>
        ))}
      </div>

      {/* Nội dung từng Tab */}
      {activeTab === 'ZONES' && (
        <DataTable
          columns={zoneColumns}
          rows={filteredZones}
          rowKey={(row, idx) => row.id || idx}
          loading={zonesLoading}
        />
      )}

      {activeTab === 'DENS' && (
        <DataTable
          columns={denColumns}
          rows={filteredDens}
          rowKey={(row, idx) => row.id || idx}
          loading={densLoading}
        />
      )}

      {activeTab === 'ECOSYSTEMS' && (
        <div>
          {ecosystemsLoading ? (
            <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
              [LOADING MONSTER ECOSYSTEMS...]
            </div>
          ) : allEcosystems.length === 0 ? (
            <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
              [NO ECOSYSTEM RECORDS]
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 font-mono text-xs tabular-nums">
              {allEcosystems.map((eco) => {
                const speciesEntries = Object.entries(eco.populations || {});
                return (
                  <div
                    key={eco.id}
                    className={`flex flex-col justify-between border-2 bg-surface p-4 ${
                      eco.isExtinct ? 'border-accent-crimson' : 'border-border-strong'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                        <span className="font-sans text-sm font-bold uppercase text-ink-primary">
                          {eco.displayName}
                        </span>
                        <StatusTag
                          label={eco.isExtinct ? 'TUYỆT CHỦNG // BOSS EVENT' : 'ACTIVE'}
                          variant={eco.isExtinct ? 'crimson' : 'emerald'}
                        />
                      </div>

                      {eco.isExtinct && (
                        <div className="border border-accent-crimson bg-canvas p-2.5 text-[11px] text-accent-crimson">
                          <strong>[CẢNH BÁO BOSS THẾ GIỚI]:</strong>{' '}
                          {lang === 'vi'
                            ? 'Họ quái đã bị săn cạn, kích hoạt Boss Thế Giới! Quân số sẽ đặt lại sau khi Boss bị tiêu diệt.'
                            : 'Family hunted to extinction, triggering World Boss! Population resets once Boss is slain.'}
                          {eco.extinctSince > 0 && (
                            <div className="mt-1 text-[10px] text-ink-secondary">
                              {lang === 'vi' ? 'Thời điểm:' : 'Since:'}{' '}
                              {formatDateTime(eco.extinctSince, lang)}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {speciesEntries.map(([speciesId, count]) => (
                          <div
                            key={speciesId}
                            className="flex items-center justify-between border-b border-border-subtle/60 pb-1 last:border-b-0"
                          >
                            <span className="text-ink-secondary">{speciesId}</span>
                            <strong
                              className={
                                Number(count) <= 0 ? 'text-accent-crimson' : 'text-ink-primary'
                              }
                            >
                              {Number(count || 0).toLocaleString('vi-VN')}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-border-strong pt-2 font-bold">
                      <span className="text-ink-secondary">
                        {lang === 'vi' ? 'TỔNG QUÂN SỐ:' : 'TOTAL POPULATION:'}
                      </span>
                      <span
                        className={
                          eco.isExtinct ? 'text-accent-crimson' : 'text-accent-emerald'
                        }
                      >
                        {Number(eco.totalPopulation || 0).toLocaleString('vi-VN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'WAYSTONES' && (
        <DataTable
          columns={waystoneColumns}
          rows={allWaystones}
          rowKey={(row, idx) => row.id || idx}
          loading={waystonesLoading}
        />
      )}

      {activeTab === 'SAFEZONES' && (
        <DataTable
          columns={safezoneColumns}
          rows={filteredSafezones}
          rowKey={(row, idx) => row.id || idx}
          loading={safezonesLoading}
        />
      )}
    </div>
  );
}