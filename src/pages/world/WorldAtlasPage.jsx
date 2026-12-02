import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { worldApi } from '../../api/services/world.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import {
  getFamilyLocalizedName,
  getMobLocalizedName,
  getZoneLocalizedName,
  resolveNearestMainCity,
} from '../../utils/worldLocalization.util';
import StatusTag from '../../components/ui/StatusTag';
import WorldRadarCanvas from './components/WorldRadarCanvas';
import WorldInspectorPanel from './components/WorldInspectorPanel';
import WorldZonesTab from './components/WorldZonesTab';
import WorldDensTab from './components/WorldDensTab';
import WorldEcosystemsTab from './components/WorldEcosystemsTab';
import WorldWaystonesTab from './components/WorldWaystonesTab';
import WorldSafezonesTab from './components/WorldSafezonesTab';

export default function WorldAtlasPage() {
  const { lang } = useLanguage();

  const [selectedWorld, setSelectedWorld] = useState('world');
  const [layerFilter, setLayerFilter] = useState('ALL');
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

  const radarSectionRef = useRef(null);
  const tableSectionRef = useRef(null);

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
  const rawZones = Array.isArray(zonesData?.zones) ? zonesData.zones : [];
  const rawDens = Array.isArray(densData?.dens) ? densData.dens : [];
  const allEcosystems = Array.isArray(ecosystemsData?.ecosystems)
    ? ecosystemsData.ecosystems
    : [];
  const allWaystones = Array.isArray(waystonesData) ? waystonesData : [];

  const isVipIntelUnlocked = Boolean(zonesData?.isVipIntelUnlocked);
  const hiddenLowStageCount = Number(zonesData?.hiddenLowStageCount || 0);

  const enrichedZones = rawZones.map((z) => ({
    ...z,
    localizedName: getZoneLocalizedName(z.configId, z.growthStage, lang),
    localizedFamily: getFamilyLocalizedName(z.familyId, lang),
    nearestTown: resolveNearestMainCity(
      z.world,
      z.coordinates?.x,
      z.coordinates?.z,
      allSafezones
    ),
  }));

  const enrichedDens = rawDens.map((d) => ({
    ...d,
    localizedMob: getMobLocalizedName(d.mobType, lang),
    nearestTown: resolveNearestMainCity(
      d.world,
      d.coordinates?.x,
      d.coordinates?.z,
      allSafezones
    ),
  }));

  const worldOptions = Array.from(
    new Set([
      'world',
      ...allSafezones.map((s) => s.world).filter(Boolean),
      ...enrichedZones.map((z) => z.world).filter(Boolean),
      ...enrichedDens.map((d) => d.world).filter(Boolean),
    ])
  );

  const matchesLayer = (layer) => layerFilter === 'ALL' || layer === layerFilter;

  const filteredSafezones = allSafezones.filter((sz) => sz.world === selectedWorld);
  const filteredZones = enrichedZones.filter(
    (z) => z.world === selectedWorld && matchesLayer(z.layer)
  );
  const filteredDens = enrichedDens.filter((d) => {
    if (d.world !== selectedWorld) return false;
    const denLayer = d.isRift || (d.coordinates?.y ?? 64) < 50 ? 'UNDERGROUND' : 'SURFACE';
    return matchesLayer(denLayer);
  });
  const filteredWaystones = allWaystones.filter((ws) => {
    if (!ws.coordinates) return true;
    if (ws.coordinates.world !== selectedWorld) return false;
    return matchesLayer(ws.coordinates.layer);
  });

  // Cuộn mép trên khung Bảng dữ liệu chạm sát đỉnh màn hình để khuất hoàn toàn Radar Map
  const handleSelectSubTab = (tabKey) => {
    setActiveTab(tabKey);
    requestAnimationFrame(() => {
      if (!tableSectionRef.current) return;
      const rect = tableSectionRef.current.getBoundingClientRect();
      const targetScrollY = Math.max(0, window.scrollY + rect.top);
      window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
    });
  };

  const allTerritoriesForInspector = [
    ...filteredSafezones.map((s) => ({ ...s, kind: 'SAFEZONE' })),
    ...filteredWaystones.map((w) => ({ ...w, kind: 'WAYSTONE' })),
    ...filteredDens.map((d) => ({ ...d, kind: 'DEN' })),
    ...filteredZones.map((z) => ({ ...z, kind: 'ZONE' })),
  ];

  // Cuộn vừa khít khung Radar Map vào trọn 1 màn hình khi bấm [BẢN ĐỒ]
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
    requestAnimationFrame(() => {
      if (!radarSectionRef.current) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const rect = radarSectionRef.current.getBoundingClientRect();
      const targetScrollY = Math.max(0, window.scrollY + rect.top - 12);
      window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
    });
  };

  const handleSyncAll = () => {
    reloadSafezones();
    reloadZones();
    reloadDens();
    reloadEcosystems();
    reloadWaystones();
  };

  const inspectorKey = selectedEntity
    ? `${selectedEntity.kind}-${
        selectedEntity.id || selectedEntity.waystoneId || selectedEntity.displayName
      }`
    : 'none';

  return (
    <div className="animate-fade-slide-up space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-none border border-border-strong bg-surface p-4">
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
          <select
            value={selectedWorld}
            onChange={(e) => setSelectedWorld(e.target.value)}
            className="cursor-pointer rounded-none border border-border-strong bg-canvas px-2.5 py-1.5 font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
          >
            {worldOptions.map((w) => (
              <option key={w} value={w}>
                WORLD: {w}
              </option>
            ))}
          </select>

          <div className="flex rounded-none border border-border-strong bg-canvas">
            {[
              { key: 'ALL', label: lang === 'vi' ? 'TẤT CẢ TẦNG' : 'ALL LAYERS' },
              { key: 'SURFACE', label: 'SURFACE (Y>=50)' },
              { key: 'UNDERGROUND', label: 'CAVE / RIFT (Y<50)' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setLayerFilter(item.key)}
                className={`cursor-pointer rounded-none px-2.5 py-1.5 text-[11px] font-bold transition-colors duration-150 ${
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
            className="cursor-pointer rounded-none border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald"
          >
            [{lang === 'vi' ? 'ĐỒNG BỘ' : 'SYNC'}]
          </button>
        </div>
      </div>

      {/* Banner VIP Intel */}
      {!isVipIntelUnlocked && hiddenLowStageCount > 0 && (
        <div className="animate-fade-slide-up flex flex-wrap items-center justify-between gap-2 rounded-none border border-accent-amber bg-surface px-4 py-2.5 font-mono text-xs">
          <span className="text-ink-primary">
            <strong className="text-accent-amber">[VIP INTEL]:</strong>{' '}
            {lang === 'vi'
              ? `Hiện có ${hiddenLowStageCount} Vùng quái sơ cấp (Stage 1 – 2) đang ẩn với tài khoản thường. Nâng cấp VIP để mở khóa toàn bộ dữ liệu định vị.`
              : `${hiddenLowStageCount} early-stage Zones (Stage 1–2) are hidden for standard accounts. Upgrade to VIP to unlock full radar intel.`}
          </span>
          <Link
            to="/shop"
            className="rounded-none border border-border-strong bg-accent-amber px-3 py-1 font-bold text-white transition-colors duration-150 hover:bg-ink-primary"
          >
            [{lang === 'vi' ? 'MỞ KHÓA VIP' : 'UNLOCK VIP'}]
          </Link>
        </div>
      )}

      {/* Khối 1: Bản đồ Radar gọn trong 1 màn hình */}
      <div
        ref={radarSectionRef}
        className={
          isFullscreen ? 'fixed inset-0 z-50 flex flex-col bg-canvas p-3' : 'space-y-2'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-none border border-border-strong bg-subheader px-4 py-2 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2">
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
            ].map((toggle) => {
              const active = showLayers[toggle.key];
              return (
                <label
                  key={toggle.key}
                  className={`flex cursor-pointer select-none items-center gap-1.5 rounded-none border px-2.5 py-1 font-bold transition-colors duration-150 ${
                    active
                      ? 'border-border-strong bg-surface text-ink-primary hover:bg-canvas'
                      : 'border-border-subtle bg-canvas/70 text-ink-secondary hover:border-border-strong'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) =>
                      setShowLayers((prev) => ({ ...prev, [toggle.key]: e.target.checked }))
                    }
                  />
                  <span>{toggle.label}</span>
                </label>
              );
            })}
          </div>

          <span className="text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? 'Bấm vào điểm/vòng tròn bất kỳ trên bản đồ để soi chi tiết'
              : 'Click any marker or territory circle to inspect'}
          </span>
        </div>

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
            <div
              key={inspectorKey}
              className="animate-fade-slide-up mt-3 lg:absolute lg:top-24 lg:right-3 lg:mt-0 lg:w-88 lg:max-h-[calc(100%-115px)] lg:overflow-y-auto"
            >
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

      {/* Khối 2: Bảng dữ liệu & Sub-header liền khối gọn trong 1 màn hình */}
      <section ref={tableSectionRef} className="min-h-screen space-y-2.5 bg-canvas pt-3">
        <div className="grid grid-cols-2 rounded-none border-2 border-border-strong bg-surface font-mono text-xs sm:grid-cols-3 lg:grid-cols-5">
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
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleSelectSubTab(tab.key)}
                className={`cursor-pointer rounded-none border-b border-r border-border-strong px-3 py-2.5 text-center font-bold transition-colors duration-150 last:border-r-0 lg:border-b-0 ${
                  isActive
                    ? 'bg-ink-primary text-white'
                    : 'bg-surface text-ink-secondary hover:bg-subheader hover:text-ink-primary'
                }`}
              >
                [{tab.label}]
              </button>
            );
          })}
        </div>

        <div key={activeTab} className="animate-fade-slide-up">
          {activeTab === 'ZONES' && (
            <WorldZonesTab
              zones={filteredZones}
              loading={zonesLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}

          {activeTab === 'DENS' && (
            <WorldDensTab
              dens={filteredDens}
              loading={densLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}

          {activeTab === 'ECOSYSTEMS' && (
            <WorldEcosystemsTab
              ecosystems={allEcosystems}
              loading={ecosystemsLoading}
              lang={lang}
            />
          )}

          {activeTab === 'WAYSTONES' && (
            <WorldWaystonesTab
              waystones={allWaystones}
              loading={waystonesLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}

          {activeTab === 'SAFEZONES' && (
            <WorldSafezonesTab
              safezones={filteredSafezones}
              loading={safezonesLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}
        </div>
      </section>
    </div>
  );
}