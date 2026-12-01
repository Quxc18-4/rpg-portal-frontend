import { useMemo, useState } from 'react';
import { useLanguage } from '../../../hooks/useLanguage';
import { resolveMediaUrl } from '../../../api/services/content.api';

function extractYoutubeEmbedUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    let videoId = '';
    if (parsed.hostname.includes('youtu.be')) {
      videoId = parsed.pathname.replace('/', '').split('/')[0];
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.replace('/embed/', '').split('/')[0];
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.replace('/shorts/', '').split('/')[0];
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    return videoId ? `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1` : '';
  } catch {
    return '';
  }
}

function isLocalVideoFile(url, clipType) {
  if (clipType === 'LOCAL_VIDEO') return true;
  if (!url) return false;
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

function getMetricAtLevel(metric, level) {
  if (!metric) return 0;
  if (Array.isArray(metric.levelValues) && metric.levelValues[level - 1] !== undefined) {
    return metric.levelValues[level - 1];
  }
  const base = Number(metric.base || 0);
  const perLevel = Number(metric.perLevel || 0);
  return Math.round((base + perLevel * (level - 1)) * 100) / 100;
}

function getPassiveBonusAtLevel(bonus, level) {
  if (!bonus) return 0;
  if (Array.isArray(bonus.levelValues) && bonus.levelValues[level - 1] !== undefined) {
    return Number(bonus.levelValues[level - 1]) || 0;
  }
  const base = Number(bonus.base || 0);
  const perLevel = Number(bonus.perLevel || 0);
  return Math.round((base + perLevel * (level - 1)) * 100) / 100;
}

function renderDifficultyDiamonds(difficulty = 3) {
  const filled = Math.max(1, Math.min(5, Number(difficulty) || 3));
  return '◆'.repeat(filled) + '◇'.repeat(5 - filled);
}

function formatVersionNumber(versionTag) {
  const raw = String(versionTag || '1.0').trim();
  const stripped = raw.replace(/^patch[_\s-]*/i, '').trim();
  return stripped || '1.0';
}

function splitParagraphsByNewline(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseLevelBreakdown(levelDesc) {
  if (!levelDesc || typeof levelDesc !== 'string') return { header: '', items: [] };
  const colonIdx = levelDesc.indexOf(':');
  let header = '';
  let body = levelDesc;

  if (colonIdx > 0 && colonIdx < 32) {
    header = levelDesc.slice(0, colonIdx).trim();
    body = levelDesc.slice(colonIdx + 1).trim();
  }

  const rawItems = body
    .split(/\s*[•|]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  const dedupedItems = rawItems.filter((item) => {
    const clean = item.trim();
    if (/^(cd|hồi chiêu|cooldown)\s*:?\s*\d+(\.\d+)?s$/i.test(clean)) return false;
    if (/^\d+(\.\d+)?\s*(mana|rage|nộ|stamina|thể lực|năng lượng)$/i.test(clean)) return false;
    if (/^\d+(\.\d+)?%\s*(st|sát thương|dmg|damage)$/i.test(clean)) return false;
    return true;
  });

  return { header, items: dedupedItems };
}

export default function ClassShowcaseSection({
  classes = [],
  loading = false,
  isAdmin = false,
  onOpenCreateClass,
  onOpenEditClass,
}) {
  const { lang } = useLanguage();
  const [selectedCode, setSelectedCode] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [previewLevel, setPreviewLevel] = useState(1);

  const [onlyWithClip, setOnlyWithClip] = useState(false);
  const [skillQuery, setSkillQuery] = useState('');
  const [expandVideo, setExpandVideo] = useState(false);

  const validClasses = useMemo(
    () => classes.filter((c) => c && typeof c.code === 'string' && c.code.trim().length > 0),
    [classes]
  );

  const activeClass = useMemo(
    () => validClasses.find((c) => c.code === selectedCode) || validClasses[0] || null,
    [validClasses, selectedCode]
  );

  const allSkills = useMemo(() => activeClass?.skills || [], [activeClass]);

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return allSkills.filter((sk) => {
      if (onlyWithClip && (!sk.clipUrl || sk.clipType === 'NONE')) return false;
      if (!q) return true;
      const inName = String(sk.name || '').toLowerCase().includes(q);
      const inDesc = String(sk.description || '').toLowerCase().includes(q);
      return inName || inDesc;
    });
  }, [allSkills, onlyWithClip, skillQuery]);

  const activeSkillsList = useMemo(
    () => filteredSkills.filter((sk) => !sk.isPassive),
    [filteredSkills]
  );

  const passiveSkillsList = useMemo(
    () => filteredSkills.filter((sk) => Boolean(sk.isPassive)),
    [filteredSkills]
  );

  const orderedVisibleSkills = useMemo(
    () => [...activeSkillsList, ...passiveSkillsList],
    [activeSkillsList, passiveSkillsList]
  );

  const activeSkill = useMemo(() => {
    if (orderedVisibleSkills.length === 0) return allSkills[0] || null;
    return (
      orderedVisibleSkills.find(
        (sk, idx) => (sk.skillId || `${sk.name}-${idx}`) === selectedSkillId
      ) || orderedVisibleSkills[0]
    );
  }, [orderedVisibleSkills, allSkills, selectedSkillId]);

  const maxSkillLevel = Math.max(1, activeSkill?.maxLevel || 1);
  const safePreviewLevel =
    previewLevel >= 1 && previewLevel <= maxSkillLevel ? previewLevel : 1;

  const accentColor = activeClass?.accentColor || '#B45309';
  const bannerUrl = resolveMediaUrl(activeClass?.bannerUrl);
  const artworkUrl = resolveMediaUrl(activeClass?.artworkUrl);
  const loreParagraphs = useMemo(
    () => splitParagraphsByNewline(activeClass?.lore),
    [activeClass?.lore]
  );

  const combatBars = [
    { key: 'attack', label: lang === 'vi' ? 'TẤN CÔNG' : 'ATTACK', value: activeClass?.stats?.attack ?? 70 },
    { key: 'defense', label: lang === 'vi' ? 'PHÒNG THỦ' : 'DEFENSE', value: activeClass?.stats?.defense ?? 70 },
    { key: 'mobility', label: lang === 'vi' ? 'CƠ ĐỘNG' : 'MOBILITY', value: activeClass?.stats?.mobility ?? 70 },
    { key: 'control', label: lang === 'vi' ? 'KHỐNG CHẾ' : 'CONTROL', value: activeClass?.stats?.control ?? 70 },
  ];

  const renderSkillCard = (sk, idx) => {
    const keyId = sk.skillId || `${sk.name}-${idx}`;
    const isSelected = activeSkill === sk;
    const hasClip = Boolean(sk.clipUrl && sk.clipType !== 'NONE');
    const reqLv = Math.max(1, Number(sk.requiredPlayerLevel || 1));

    return (
      <button
        key={keyId}
        type="button"
        onClick={() => {
          setSelectedSkillId(keyId);
          setPreviewLevel(1);
        }}
        style={
          isSelected
            ? {
                borderColor: accentColor,
                backgroundColor: '#26211C',
              }
            : undefined
        }
        className={`flex flex-col justify-between border-2 px-3 py-2.5 text-left transition-colors duration-150 ${
          isSelected
            ? 'text-white'
            : 'border-t-[#373737] border-l-[#373737] border-b-[#57534E] border-r-[#57534E] bg-[#1D1916] text-stone-300 hover:bg-[#25201C]'
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-1.5 font-mono text-[10px]">
          <span
            className={`tabular-nums ${
              reqLv > 1 ? 'text-amber-400/90' : 'text-stone-400'
            }`}
          >
            {lang === 'vi' ? `MỞ KHÓA LV.${reqLv}` : `UNLOCK LV.${reqLv}`}
          </span>
          {hasClip && (
            <span className="bg-amber-600 px-1 font-bold text-[#141210]">
              [CLIP]
            </span>
          )}
        </div>

        <div className="line-clamp-1 text-xs font-extrabold text-amber-50 sm:text-[13px]">
          {sk.name}
        </div>
      </button>
    );
  };

  const renderSkillMedia = () => {
    const rawUrl = activeSkill?.clipUrl || '';
    const clipType = activeSkill?.clipType || 'NONE';

    if (isLocalVideoFile(rawUrl, clipType)) {
      const videoSrc = resolveMediaUrl(rawUrl);
      return (
        <div className="aspect-video w-full overflow-hidden border-2 border-amber-600/80 bg-black">
          <video
            key={videoSrc}
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
            controls
            className="h-full w-full object-cover"
          />
        </div>
      );
    }

    const embedUrl = extractYoutubeEmbedUrl(rawUrl);
    if (embedUrl) {
      return (
        <div className="aspect-video w-full overflow-hidden border-2 border-amber-600/80 bg-black">
          <iframe
            key={embedUrl}
            src={embedUrl}
            title={activeSkill?.name || 'Skill Preview'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      );
    }

    return (
      <div className="flex aspect-video w-full items-center justify-center border border-amber-500 bg-[#12100E] p-4 font-mono text-xs text-amber-400">
        {lang === 'vi' ? '[LIÊN KẾT MEDIA KHÔNG HỢP LỆ]' : '[INVALID MEDIA URL]'}
      </div>
    );
  };

  const hasActiveClip = Boolean(
    activeSkill?.clipUrl && activeSkill?.clipType && activeSkill.clipType !== 'NONE'
  );

  const damageVal = getMetricAtLevel(activeSkill?.weaponDamagePct, safePreviewLevel);
  const cooldownVal = getMetricAtLevel(activeSkill?.cooldown, safePreviewLevel);
  const costVal = getMetricAtLevel(activeSkill?.resourceCost, safePreviewLevel);

  const visibleStatBoxes = [
    damageVal > 0 && {
      key: 'dmg',
      label: lang === 'vi' ? 'SÁT THƯƠNG VŨ KHÍ' : 'WEAPON DMG',
      value: `${damageVal}%`,
      colorClass: 'text-rose-400',
    },
    cooldownVal > 0 && {
      key: 'cd',
      label: lang === 'vi' ? 'HỒI CHIÊU' : 'COOLDOWN',
      value: `${cooldownVal}s`,
      colorClass: 'text-amber-400',
    },
    costVal > 0 && {
      key: 'cost',
      label: lang === 'vi'
        ? `TIÊU HAO (${activeClass?.resourceType || 'TÀI NGUYÊN'})`
        : `COST (${activeClass?.resourceType || 'RESOURCE'})`,
      value: `${costVal}`,
      colorClass: 'text-sky-400',
    },
  ].filter(Boolean);

  const currentLevelDesc =
    Array.isArray(activeSkill?.levelDescriptions) &&
    activeSkill.levelDescriptions[safePreviewLevel - 1]
      ? activeSkill.levelDescriptions[safePreviewLevel - 1]
      : '';

  const levelBreakdown = parseLevelBreakdown(currentLevelDesc);

  const hasPassiveBonuses =
    Array.isArray(activeSkill?.passiveBonuses) && activeSkill.passiveBonuses.length > 0;

  const shouldShowPassiveBonuses =
    hasPassiveBonuses && (!currentLevelDesc || maxSkillLevel > 1);

  const isDiffMode = Boolean(currentLevelDesc && maxSkillLevel > 1);

  const skillDescParagraphs = splitParagraphsByNewline(activeSkill?.description);
  const unlockPlayerLevel = Math.max(1, Number(activeSkill?.requiredPlayerLevel || 1));

  const clipSourceLabel =
    activeSkill?.clipType === 'LOCAL_VIDEO'
      ? lang === 'vi'
        ? 'Video thực chiến In-Game'
        : 'In-Game Combat Footage'
      : lang === 'vi'
      ? 'Video minh họa YouTube'
      : 'YouTube Showcase';

  return (
    <section className="border-2 border-border-strong bg-[#161412] text-stone-100">
      {/* 1. HEADER HỘI QUÁN MẠO HIỂM GIẢ */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#3A322A] bg-[#1F1B17] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
            <span>
              {lang === 'vi'
                ? '[ĐẠI SẢNH MẠO HIỂM GIẢ // SỔ BỘ HỆ PHÁI]'
                : "[ADVENTURER'S GUILD HALL // CLASS REGISTRY]"}
            </span>
            <span className="text-stone-500">|</span>
            <span className="text-stone-300 tabular-nums">
              {validClasses.length} {lang === 'vi' ? 'HỆ PHÁI HIỆN HÀNH' : 'ACTIVE ORDERS'}
            </span>
          </div>
          <h2 className="mt-1 text-lg font-extrabold uppercase tracking-tight text-amber-50 sm:text-2xl">
            {lang === 'vi'
              ? 'ĐẠI SẢNH HỆ PHÁI & SỔ BỘ KỸ NĂNG'
              : 'GUILD CLASS HALL & SKILL CODEX'}
          </h2>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {activeClass && (
              <button
                type="button"
                onClick={() => onOpenEditClass?.(activeClass)}
                className="border border-amber-500 bg-[#161412] px-3 py-1.5 font-mono text-xs font-bold uppercase text-amber-400 transition-colors duration-150 hover:bg-amber-500 hover:text-[#161412]"
              >
                {lang === 'vi' ? `[CHỈNH SỬA ${activeClass.code}]` : `[EDIT ${activeClass.code}]`}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenCreateClass?.()}
              className="border border-accent-emerald bg-accent-emerald px-3 py-1.5 font-mono text-xs font-bold uppercase text-white transition-colors duration-150 hover:opacity-90"
            >
              {lang === 'vi' ? '[+ THÊM CLASS]' : '[+ NEW CLASS]'}
            </button>
          </div>
        )}
      </div>

      {/* 2. BỨC TƯỜNG HUY HIỆU 7 HỆ PHÁI */}
      {loading ? (
        <div className="p-8 font-mono text-xs uppercase text-amber-300">
          {lang === 'vi' ? '[ĐANG MỞ SỔ BỘ HỘI QUÁN...]' : '[OPENING GUILD REGISTRY...]'}
        </div>
      ) : !activeClass ? (
        <div className="p-8 font-mono text-xs uppercase text-stone-400">
          {lang === 'vi' ? '[CHƯA CÓ DỮ LIỆU HỆ PHÁI]' : '[NO CLASS DATA AVAILABLE]'}
        </div>
      ) : (
        <>
          <div className="border-b-2 border-[#3A322A] bg-[#12100E] p-4">
            <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
              <span>
                {lang === 'vi'
                  ? '▸ CHỌN HUY HIỆU NGHỀ NGHIỆP ĐỂ XEM HỒ SƠ CHIẾN ĐẤU'
                  : '▸ SELECT A GUILD CLASS CREST TO INSPECT DOSSIER'}
              </span>
              <span className="text-amber-400">[{activeClass.code}]</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {validClasses.map((cls) => {
                const isSelected = cls.code === activeClass.code;
                const clsAccent = cls.accentColor || '#B45309';
                const thumbSrc = resolveMediaUrl(cls.artworkUrl);

                return (
                  <button
                    key={cls.code}
                    type="button"
                    onClick={() => {
                      setSelectedCode(cls.code);
                      setSelectedSkillId('');
                      setPreviewLevel(1);
                      setSkillQuery('');
                      setOnlyWithClip(false);
                    }}
                    style={
                      isSelected
                        ? {
                            borderColor: clsAccent,
                            backgroundColor: '#241F1A',
                          }
                        : undefined
                    }
                    className={`group relative flex flex-col justify-between border-2 p-2.5 text-left transition-colors duration-150 ${
                      isSelected
                        ? 'text-white'
                        : 'border-[#332C25] bg-[#1A1714] text-stone-300 hover:border-amber-700/80 hover:bg-[#211D19]'
                    }`}
                  >
                    <div
                      style={{ backgroundColor: isSelected ? clsAccent : '#3A322A' }}
                      className="mb-2 h-1 w-full transition-colors duration-150"
                    />

                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border-2 border-t-[#373737] border-l-[#373737] border-b-[#A8A29E] border-r-[#A8A29E] bg-[#292524]">
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={cls.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span
                            style={{ color: clsAccent }}
                            className="font-mono text-xs font-extrabold"
                          >
                            {cls.code.slice(0, 3)}
                          </span>
                        )}
                      </div>

                      <span
                        style={{ color: isSelected ? clsAccent : '#A8A29E' }}
                        className="border border-[#332C25] bg-[#141210] px-1.5 py-0.5 font-mono text-[10px] font-bold"
                      >
                        {cls.resourceType || 'STAMINA'}
                      </span>
                    </div>

                    <div className="mt-2.5">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                        [{cls.code}]
                      </div>
                      <div className="truncate text-xs font-extrabold uppercase text-amber-50">
                        {cls.name}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-[#2E2720] pt-1.5 font-mono text-[10px]">
                      <span className="text-amber-400">
                        {renderDifficultyDiamonds(cls.difficulty)}
                      </span>
                      <span className="text-stone-400 tabular-nums">
                        {cls.skills?.length || 0} {lang === 'vi' ? 'CHIÊU' : 'SK'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. HỒ SƠ MẠO HIỂM GIẢ CỦA CLASS ĐANG CHỌN */}
          <div key={activeClass.code} className="animate-fade-slide-up">
            <div className="relative overflow-hidden border-b-2 border-[#3A322A] bg-[#1B1815]">
              {bannerUrl && (
                <img
                  src={bannerUrl}
                  alt={`${activeClass.name} Banner`}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-[#161412]/80" />

              <div className="relative z-10 grid grid-cols-1 gap-5 p-5 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <div
                    style={{ borderColor: accentColor }}
                    className="relative flex aspect-square w-full items-center justify-center overflow-hidden border-2 bg-[#12100E] p-1.5"
                  >
                    <div className="flex h-full w-full items-center justify-center overflow-hidden border border-amber-700/40 bg-[#1A1714]">
                      {artworkUrl ? (
                        <img
                          src={artworkUrl}
                          alt={activeClass.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="p-4 text-center font-mono">
                          <div
                            style={{ color: accentColor }}
                            className="text-2xl font-extrabold tracking-widest"
                          >
                            [{activeClass.code}]
                          </div>
                          <div className="mt-1 text-[10px] uppercase text-stone-500">
                            {lang === 'vi' ? '[HUY HIỆU HỆ PHÁI]' : '[GUILD EMBLEM]'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span
                        style={{ backgroundColor: accentColor, borderColor: accentColor }}
                        className="shrink-0 border px-2.5 py-0.5 font-bold uppercase text-white"
                      >
                        [{activeClass.code}]
                      </span>
                      <span className="border border-amber-700/70 bg-[#231E19] px-2.5 py-0.5 text-amber-200">
                        {activeClass.roleTag}
                      </span>
                      <span className="shrink-0 border border-stone-700 bg-[#141210] px-2 py-0.5 text-stone-400 tabular-nums">
                        [{formatVersionNumber(activeClass.versionTag)}]
                      </span>
                    </div>

                    <h3 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-amber-50 sm:text-3xl">
                      {activeClass.name}
                    </h3>

                    <div
                      style={{ borderLeftColor: accentColor }}
                      className="mt-3 space-y-2 border border-[#332C25] border-l-4 bg-[#12100E]/90 px-4 py-3 text-xs leading-relaxed text-stone-200 whitespace-pre-line sm:text-sm"
                    >
                      {loreParagraphs.map((para, pIdx) => (
                        <p key={pIdx}>{para}</p>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 font-mono text-xs">
                    <div className="border-2 border-t-[#373737] border-l-[#373737] border-b-[#78716C] border-r-[#78716C] bg-[#24201C] p-2.5">
                      <div className="text-[10px] uppercase text-stone-400">
                        {lang === 'vi' ? 'MÁU TỐI ĐA' : 'MAX HEALTH'}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-emerald-400 tabular-nums">
                        {activeClass.maxHealth ?? 1000} HP
                      </div>
                    </div>
                    <div className="border-2 border-t-[#373737] border-l-[#373737] border-b-[#78716C] border-r-[#78716C] bg-[#24201C] p-2.5">
                      <div className="text-[10px] uppercase text-stone-400">
                        {activeClass.resourceType || (lang === 'vi' ? 'TÀI NGUYÊN' : 'RESOURCE')}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-sky-400 tabular-nums">
                        {activeClass.maxResource ?? 100}
                      </div>
                    </div>
                    <div className="border-2 border-t-[#373737] border-l-[#373737] border-b-[#78716C] border-r-[#78716C] bg-[#24201C] p-2.5">
                      <div className="text-[10px] uppercase text-stone-400">
                        {lang === 'vi' ? 'ĐỘ KHÓ' : 'DIFFICULTY'}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-amber-400 tabular-nums">
                        {renderDifficultyDiamonds(activeClass.difficulty)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-center space-y-3 border-2 border-[#3A322A] bg-[#141210] p-4 lg:col-span-4">
                  <div className="flex items-center justify-between border-b border-[#2E2720] pb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    <span>
                      {lang === 'vi' ? '[ĐÁNH GIÁ CHIẾN ĐẤU]' : '[COMBAT EVALUATION]'}
                    </span>
                    <span className="text-stone-500">
                      {lang === 'vi' ? 'XẾP HẠNG HỘI QUÁN' : 'GUILD RATING'}
                    </span>
                  </div>
                  {combatBars.map((bar) => (
                    <div key={bar.key} className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="text-stone-300">{bar.label}</span>
                        <span className="font-bold text-amber-100 tabular-nums">{bar.value}%</span>
                      </div>
                      <div className="h-2.5 w-full border border-[#3A322A] bg-[#1F1B17]">
                        <div
                          style={{
                            width: `${Math.min(100, Math.max(0, bar.value))}%`,
                            backgroundColor: accentColor,
                          }}
                          className="h-full transition-[width] duration-300"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. SỔ BỘ KỸ NĂNG TÁCH RIÊNG 2 HÀNG: CHỦ ĐỘNG & BỊ ĐỘNG */}
            <div className="border-b-2 border-[#3A322A] bg-[#141210] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2E2720] pb-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="font-bold uppercase text-amber-400">
                    {lang === 'vi'
                      ? `[SỔ BỘ KỸ NĂNG // ${filteredSkills.length}/${allSkills.length}]`
                      : `[SKILL CODEX // ${filteredSkills.length}/${allSkills.length}]`}
                  </span>

                  <button
                    type="button"
                    onClick={() => setOnlyWithClip((prev) => !prev)}
                    className={`border px-2.5 py-1 text-[11px] font-bold uppercase transition-colors duration-150 ${
                      onlyWithClip
                        ? 'border-amber-500 bg-amber-600 text-[#141210]'
                        : 'border-[#3A322A] bg-[#1C1815] text-stone-400 hover:text-white'
                    }`}
                  >
                    {lang === 'vi' ? '[CHỈ HIỆN KỸ NĂNG CÓ CLIP]' : '[WITH CLIP ONLY]'}
                  </button>
                </div>

                <div className="w-full sm:w-64">
                  <input
                    type="text"
                    value={skillQuery}
                    onChange={(e) => setSkillQuery(e.target.value)}
                    placeholder={
                      lang === 'vi' ? 'Tìm tên hoặc mô tả kỹ năng...' : 'Search skill name...'
                    }
                    className="w-full border border-[#443B32] bg-[#1C1815] px-3 py-1.5 font-mono text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {filteredSkills.length === 0 ? (
                <div className="mt-3 border border-[#2E2720] bg-[#1A1714] px-4 py-4 font-mono text-xs text-stone-400">
                  {lang === 'vi'
                    ? '[KHÔNG TÌM THẤY KỸ NĂNG KHỚP TỪ KHÓA]'
                    : '[NO SKILLS MATCH CURRENT SEARCH]'}
                </div>
              ) : (
                <div className="mt-3.5 space-y-4">
                  {/* HÀNG 1: KỸ NĂNG CHỦ ĐỘNG */}
                  <div>
                    <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      <span>
                        {lang === 'vi'
                          ? `[1. KỸ NĂNG CHỦ ĐỘNG (${activeSkillsList.length})]`
                          : `[1. ACTIVE SKILLS (${activeSkillsList.length})]`}
                      </span>
                    </div>
                    {activeSkillsList.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                        {activeSkillsList.map((sk, idx) => renderSkillCard(sk, idx))}
                      </div>
                    ) : (
                      <div className="border border-[#2E2720] bg-[#1A1714] px-3 py-2 font-mono text-[11px] text-stone-500">
                        {lang === 'vi' ? '[KHÔNG CÓ]' : '[NONE]'}
                      </div>
                    )}
                  </div>

                  {/* HÀNG 2: KỸ NĂNG BỊ ĐỘNG & NỘI TẠI */}
                  <div className="border-t border-[#2E2720] pt-3.5">
                    <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      <span>
                        {lang === 'vi'
                          ? `[2. KỸ NĂNG BỊ ĐỘNG & NỘI TẠI (${passiveSkillsList.length})]`
                          : `[2. PASSIVE SKILLS (${passiveSkillsList.length})]`}
                      </span>
                    </div>
                    {passiveSkillsList.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                        {passiveSkillsList.map((sk, idx) => renderSkillCard(sk, idx))}
                      </div>
                    ) : (
                      <div className="border border-[#2E2720] bg-[#1A1714] px-3 py-2 font-mono text-[11px] text-stone-500">
                        {lang === 'vi' ? '[KHÔNG CÓ]' : '[NONE]'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 5. KHUNG CHI TIẾT KỸ NĂNG */}
            {activeSkill ? (
              <div className="grid grid-cols-1 bg-[#1B1815] lg:grid-cols-12">
                <div
                  className={`space-y-4 p-5 ${
                    !hasActiveClip || expandVideo
                      ? 'lg:col-span-12'
                      : 'border-b-2 border-[#3A322A] lg:col-span-7 lg:border-b-0 lg:border-r-2'
                  }`}
                >
                  {/* Tiêu đề chiêu & bộ chọn cấp chiêu */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#332C25] pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span
                          style={{ backgroundColor: accentColor }}
                          className="px-2 py-0.5 font-bold uppercase text-white"
                        >
                          {lang === 'vi'
                            ? activeSkill.isPassive
                              ? '[BỊ ĐỘNG]'
                              : '[CHỦ ĐỘNG]'
                            : activeSkill.isPassive
                            ? '[PASSIVE]'
                            : '[ACTIVE]'}
                        </span>
                        <span className="border border-amber-700/60 bg-[#231D16] px-2 py-0.5 text-amber-300 tabular-nums">
                          {lang === 'vi'
                            ? `MỞ KHÓA Ở CẤP NHÂN VẬT ${unlockPlayerLevel}`
                            : `UNLOCKS AT CHARACTER LV.${unlockPlayerLevel}`}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-xl font-extrabold text-amber-50">
                        {activeSkill.name}
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {maxSkillLevel > 1 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="mr-1 font-mono text-[11px] font-bold uppercase text-stone-400">
                            {lang === 'vi' ? 'CẤP CHIÊU:' : 'SKILL LV:'}
                          </span>
                          {Array.from({ length: maxSkillLevel }, (_, i) => i + 1).map((lv) => (
                            <button
                              key={lv}
                              type="button"
                              onClick={() => setPreviewLevel(lv)}
                              style={
                                safePreviewLevel === lv
                                  ? { backgroundColor: accentColor, borderColor: accentColor }
                                  : undefined
                              }
                              className={`border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums transition-colors duration-150 ${
                                safePreviewLevel === lv
                                  ? 'text-white'
                                  : 'border-[#3A322A] bg-[#141210] text-stone-400 hover:text-white'
                              }`}
                            >
                              {lv}
                            </button>
                          ))}
                        </div>
                      )}

                      {!hasActiveClip && isAdmin && (
                        <button
                          type="button"
                          onClick={() => onOpenEditClass?.(activeClass)}
                          className="border border-stone-600 bg-[#141210] px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-stone-300 hover:border-amber-500 hover:text-amber-300"
                        >
                          {lang === 'vi' ? '[+ GẮN CLIP DEMO]' : '[+ ATTACH CLIP]'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Chỉ số chiến đấu cốt lõi */}
                  {visibleStatBoxes.length > 0 && (
                    <div
                      className={`grid gap-2.5 font-mono text-xs ${
                        visibleStatBoxes.length === 1
                          ? 'grid-cols-1 sm:max-w-xs'
                          : visibleStatBoxes.length === 2
                          ? 'grid-cols-2 sm:max-w-lg'
                          : 'grid-cols-3'
                      }`}
                    >
                      {visibleStatBoxes.map((box) => (
                        <div key={box.key} className="border border-[#3A322A] bg-[#141210] p-3">
                          <div className="text-[10px] uppercase text-stone-400">{box.label}</div>
                          <div className={`mt-0.5 text-base font-extrabold tabular-nums ${box.colorClass}`}>
                            {box.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Điều kiện kỹ năng tiên quyết */}
                  {Array.isArray(activeSkill.requiredSkills) &&
                    activeSkill.requiredSkills.length > 0 && (
                      <div className="border border-amber-700/60 bg-[#231D16] px-3 py-2 font-mono text-xs text-amber-200">
                        <span className="font-bold text-amber-400">
                          {lang === 'vi' ? '[YÊU CẦU TIÊN QUYẾT] ' : '[PREREQUISITES] '}
                        </span>
                        {activeSkill.requiredSkills
                          .map((req) => `${req.skillName || req.skillId} (Lv.${req.level})`)
                          .join(' + ')}
                      </div>
                    )}

                  {/* Mô tả tổng quan */}
                  <div className="space-y-2 text-sm leading-relaxed text-stone-200 whitespace-pre-line">
                    {skillDescParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>

                  {/* Khung trên: Tổng chỉ số đạt được tại cấp đang chọn */}
                  {currentLevelDesc && (
                    <div
                      style={{ borderLeftColor: accentColor }}
                      className="space-y-2 border border-[#332C25] border-l-4 bg-[#141210] p-3.5"
                    >
                      {levelBreakdown.header && (
                        <div
                          style={{ color: accentColor }}
                          className="font-mono text-xs font-bold uppercase"
                        >
                          [{levelBreakdown.header}]
                        </div>
                      )}
                      {levelBreakdown.items.length > 0 && (
                        <div className="flex flex-wrap gap-2 font-mono text-xs">
                          {levelBreakdown.items.map((item, iIdx) => (
                            <span
                              key={iIdx}
                              className="border border-[#3A322A] bg-[#1C1815] px-2.5 py-1 text-amber-100"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Khung dưới: So sánh Cũ (đỏ) -> Mới (xanh) so với cấp liền trước */}
                  {shouldShowPassiveBonuses && (
                    <div className="space-y-2">
                      {isDiffMode && (
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-stone-400">
                          {safePreviewLevel > 1
                            ? lang === 'vi'
                              ? `[SO SÁNH NÂNG CẤP: CẤP ${safePreviewLevel - 1} -> CẤP ${safePreviewLevel}]`
                              : `[UPGRADE COMPARISON: LV.${safePreviewLevel - 1} -> LV.${safePreviewLevel}]`
                            : lang === 'vi'
                            ? '[CHỈ SỐ KHỞI ĐIỂM (CẤP 1)]'
                            : '[INITIAL STATS (LV.1)]'}
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {activeSkill.passiveBonuses.map((bonus, bIdx) => {
                          const currVal = getPassiveBonusAtLevel(bonus, safePreviewLevel);
                          const prevVal =
                            safePreviewLevel > 1
                              ? getPassiveBonusAtLevel(bonus, safePreviewLevel - 1)
                              : 0;
                          const unit = bonus.unit || '';
                          const formatVal = (v) => `${v >= 0 ? '+' : ''}${v}${unit}`;

                          return (
                            <div
                              key={`${bonus.statName}-${bIdx}`}
                              className="flex items-center justify-between gap-2 border border-[#3A322A] bg-[#141210] px-3 py-2 font-mono text-xs"
                            >
                              <span className="text-stone-400">{bonus.statName}</span>

                              {!isDiffMode || safePreviewLevel === 1 ? (
                                <span className="shrink-0 font-bold text-emerald-400 tabular-nums">
                                  {formatVal(currVal)}
                                </span>
                              ) : currVal === prevVal ? (
                                <span className="shrink-0 font-bold text-stone-400 tabular-nums">
                                  {formatVal(currVal)}{' '}
                                  <span className="font-normal text-stone-500">
                                    ({lang === 'vi' ? 'Không đổi' : 'Unchanged'})
                                  </span>
                                </span>
                              ) : (
                                <span className="flex shrink-0 items-center gap-1.5 font-bold tabular-nums">
                                  <span className="text-rose-400">{formatVal(prevVal)}</span>
                                  <span className="text-stone-500">-&gt;</span>
                                  <span className="text-emerald-400">{formatVal(currVal)}</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Biến thể cơ chế / Nguyên tố / Dung hợp */}
                  {Array.isArray(activeSkill.subMechanics) &&
                    activeSkill.subMechanics.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
                          {lang === 'vi'
                            ? `[CƠ CHẾ & BIẾN THỂ (${activeSkill.subMechanics.length})]`
                            : `[MECHANICS & VARIANTS (${activeSkill.subMechanics.length})]`}
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {activeSkill.subMechanics.map((sub, sIdx) => (
                            <div
                              key={sub.code || `${sub.name}-${sIdx}`}
                              className="border border-[#3A322A] bg-[#141210] p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px]">
                                <span style={{ color: accentColor }} className="font-bold uppercase">
                                  {sub.tag
                                    ? `[${sub.tag}]`
                                    : lang === 'vi'
                                    ? '[BIẾN THỂ]'
                                    : '[VARIANT]'}
                                </span>
                                {sub.recipe && (
                                  <span className="border border-[#443B32] bg-[#1E1A16] px-1.5 py-0.5 text-[10px] text-amber-200">
                                    {sub.recipe}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-xs font-bold uppercase text-amber-50">
                                {sub.name}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-stone-400">
                                {sub.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* Cột Phải: Clip minh họa */}
                {hasActiveClip && (
                  <div
                    className={`flex flex-col justify-between border-t-2 border-[#3A322A] bg-[#141210] p-5 lg:border-t-0 ${
                      expandVideo ? 'lg:col-span-12' : 'lg:col-span-5'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#2E2720] pb-2 font-mono text-[11px]">
                        <span className="font-bold uppercase text-amber-400">
                          {lang === 'vi' ? '[MINH HỌA THỰC CHIẾN]' : '[COMBAT DEMONSTRATION]'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandVideo((prev) => !prev)}
                          className="border border-[#443B32] bg-[#1E1A16] px-2 py-0.5 text-[10px] font-bold uppercase text-stone-300 hover:border-amber-500 hover:text-amber-300"
                        >
                          {expandVideo
                            ? lang === 'vi'
                              ? '[THU GỌN KHUNG]'
                              : '[COMPACT VIEW]'
                            : lang === 'vi'
                            ? '[PHÓNG TO CLIP]'
                            : '[EXPAND CLIP]'}
                        </button>
                      </div>

                      {renderSkillMedia()}

                      <div className="border border-[#2E2720] bg-[#1A1714] px-3 py-2 text-xs text-stone-300">
                        {clipSourceLabel}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center font-mono text-xs text-stone-500">
                {lang === 'vi'
                  ? '[CHỌN MỘT KỸ NĂNG Ở TRÊN ĐỂ XEM CHI TIẾT]'
                  : '[SELECT A SKILL ABOVE TO VIEW DETAILS]'}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}