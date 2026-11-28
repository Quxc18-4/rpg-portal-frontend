import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { operatorApi } from '../../api/services/operator.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import PlayerDossierCard from '../../components/rpg/dossier/PlayerDossierCard';
import PlayerInventoryViewer from '../../components/rpg/dossier/PlayerInventoryViewer';
import PlayerWorldAssetsPanel from '../../components/rpg/dossier/PlayerWorldAssetsPanel';
import PlayerMarketHistoryPanel from '../../components/rpg/dossier/PlayerMarketHistoryPanel';
import OperatorCommandQueue from './components/OperatorCommandQueue';

function PlayerInspectWorkspace({ initialUsername, onSelectNewTarget, lang }) {
  const [searchInput, setSearchInput] = useState(initialUsername);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [detailTab, setDetailTab] = useState('INVENTORY');

  const targetUsername = initialUsername;

  const {
    data: inspectData,
    loading: inspectLoading,
    error: inspectError,
    reload: reloadInspect,
  } = useAsyncData(
    () =>
      operatorApi.inspectPlayer(
        targetUsername,
        selectedSlot ? { slot: selectedSlot } : {}
      ),
    [targetUsername, selectedSlot],
    { immediate: Boolean(targetUsername) }
  );

  const { data: extraWorldData, loading: extraWorldLoading } = useAsyncData(
    async () => {
      const [quests, rewards] = await Promise.all([
        typeof operatorApi.inspectPlayerQuests === 'function'
          ? operatorApi.inspectPlayerQuests(targetUsername).catch(() => null)
          : Promise.resolve(null),
        typeof operatorApi.inspectPlayerRewards === 'function'
          ? operatorApi.inspectPlayerRewards(targetUsername).catch(() => null)
          : Promise.resolve(null),
      ]);
      return { quests, rewards };
    },
    [targetUsername],
    { immediate: Boolean(targetUsername && inspectData && detailTab === 'WORLD') }
  );

  const { data: marketData, loading: marketLoading } = useAsyncData(
    async () => {
      const [auctions, trades] = await Promise.all([
        typeof operatorApi.inspectPlayerAuctions === 'function'
          ? operatorApi.inspectPlayerAuctions(targetUsername, { page: 1, limit: 15 }).catch(() => null)
          : Promise.resolve(null),
        typeof operatorApi.inspectPlayerTrades === 'function'
          ? operatorApi.inspectPlayerTrades(targetUsername, { page: 1, limit: 15 }).catch(() => null)
          : Promise.resolve(null),
      ]);
      return { auctions, trades };
    },
    [targetUsername],
    { immediate: Boolean(targetUsername && inspectData && detailTab === 'HISTORY') }
  );

  const profile = inspectData?.profile || {};
  const activeSlot = selectedSlot ?? profile.selectedSlot ?? profile.activeSlot ?? 1;

  const questsList = Array.isArray(extraWorldData?.quests?.quests)
    ? extraWorldData.quests.quests
    : Array.isArray(extraWorldData?.quests)
    ? extraWorldData.quests
    : [];
  const rewardsList = Array.isArray(extraWorldData?.rewards?.rewards)
    ? extraWorldData.rewards.rewards
    : Array.isArray(extraWorldData?.rewards)
    ? extraWorldData.rewards
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-crimson">
            [PLAYER INSPECT 360° // DEEP AUDIT &amp; COMMAND QUEUE]
          </div>
          <div className="mt-1 font-mono text-xs text-ink-secondary">
            {lang === 'vi'
              ? 'Soi toàn bộ hồ sơ, túi đồ, kho phụ, nông trại, tài sản thế giới và gửi lệnh thực thi.'
              : 'Inspect full profile, inventories, backpacks, crops, world assets and commands.'}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/operator"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{'< OVERVIEW'}]
          </Link>
          <Link
            to="/operator/economy"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{'ECONOMY AUDIT >'}]
          </Link>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (searchInput.trim()) onSelectNewTarget(searchInput.trim());
        }}
        className="flex flex-wrap items-center gap-2 border border-border-strong bg-surface p-4 font-mono text-xs"
      >
        <span className="font-bold uppercase text-ink-primary">
          [{lang === 'vi' ? 'NHẬP TÊN NHÂN VẬT' : 'TARGET USERNAME'}]:
        </span>
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="vd: Kuuhaku"
          className="min-w-[220px] flex-1 border border-border-strong bg-canvas px-3 py-1.5 text-xs font-semibold text-ink-primary"
        />
        <button
          type="submit"
          className="border border-border-strong bg-ink-primary px-4 py-1.5 font-bold text-white hover:bg-accent-emerald"
        >
          [{lang === 'vi' ? 'TRÍCH XUẤT HỒ SƠ' : 'LOAD DOSSIER'}]
        </button>
      </form>

      {targetUsername && inspectLoading && (
        <div className="border border-border-strong bg-surface p-8 text-center font-mono text-xs text-ink-secondary">
          [{lang === 'vi' ? 'ĐANG TẢI DỮ LIỆU 360°...' : 'LOADING 360° DOSSIER...'}]
        </div>
      )}

      {targetUsername && inspectError && (
        <div className="border border-accent-crimson bg-surface p-4 font-mono text-xs font-bold text-accent-crimson">
          [ERROR // {inspectError?.message || 'PLAYER_NOT_FOUND'}]
        </div>
      )}

      {targetUsername && inspectData && !inspectLoading && (
        <div className="grid items-start gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <PlayerDossierCard
              profile={profile}
              fallbackUsername={targetUsername}
              activeSlot={activeSlot}
              onSelectSlot={(slot) => setSelectedSlot(slot)}
              onSync={reloadInspect}
              lang={lang}
            />
            <OperatorCommandQueue targetUsername={targetUsername} lang={lang} />
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-1.5 border border-border-strong bg-subheader p-2 font-mono text-xs">
              {[
                { id: 'INVENTORY', label: lang === 'vi' ? 'TÚI ĐỒ & KHO PHỤ' : 'INVENTORY & BAGS' },
                { id: 'WORLD', label: lang === 'vi' ? 'NGHỀ / THÚ / NÔNG TRẠI' : 'WORLD & CROPS' },
                { id: 'HISTORY', label: lang === 'vi' ? 'GIAO DỊCH & ĐẤU GIÁ' : 'TRADES & AUCTIONS' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`border border-border-strong px-3 py-1.5 font-bold ${
                    detailTab === t.id
                      ? 'bg-ink-primary text-white'
                      : 'bg-surface text-ink-primary hover:bg-canvas'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'INVENTORY' && (
              <PlayerInventoryViewer
                key={`${targetUsername}-${activeSlot}`}
                inventory={inspectData.inventory}
                activeSlot={activeSlot}
                onSearch={(q) => operatorApi.searchPlayerInventory(targetUsername, { q })}
                lang={lang}
              />
            )}

            {detailTab === 'WORLD' && (
              <PlayerWorldAssetsPanel
                jobsData={inspectData.jobs}
                mountsData={inspectData.mounts}
                cropsData={inspectData.crops}
                waystonesData={inspectData.waystones}
                questsList={questsList}
                rewardsList={rewardsList}
                extraLoading={extraWorldLoading}
                lang={lang}
              />
            )}

            {detailTab === 'HISTORY' && (
              <PlayerMarketHistoryPanel
                tradesList={marketData?.trades?.items || []}
                activeAuctionsList={marketData?.auctions?.active?.items || []}
                historyAuctionsList={marketData?.auctions?.history?.items || []}
                loading={marketLoading}
                lang={lang}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlayerInspectPage() {
  const { lang } = useLanguage();
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const resolvedUsername = params.username || searchParams.get('username') || '';

  return (
    <PlayerInspectWorkspace
      key={resolvedUsername || 'empty'}
      initialUsername={resolvedUsername}
      onSelectNewTarget={(nextUsername) => setSearchParams({ username: nextUsername })}
      lang={lang}
    />
  );
}