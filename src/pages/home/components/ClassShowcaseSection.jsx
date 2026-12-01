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

export default function ClassShowcaseSection({
  classes = [],
  loading = false,
  isAdmin = false,
  onOpenCreateClass,
  onOpenEditClass,
}) {
  const { lang } = useLanguage();
  const [selectedCode, setSelectedCode] = useState('');
  const [selectedSkillIndex, setSelectedSkillIndex] = useState(0);
  const [previewLevel, setPreviewLevel] = useState(1);

  const activeClass = useMemo(
    () => classes.find((c) => c.code === selectedCode) || classes[0] || null,
    [classes, selectedCode]
  );

  const skills = activeClass?.skills || [];
  const safeSkillIndex = skills[selectedSkillIndex] ? selectedSkillIndex : 0;
  const activeSkill = skills[safeSkillIndex] || null;
  const maxSkillLevel = Math.max(1, activeSkill?.maxLevel || 1);
  const safePreviewLevel =
    previewLevel >= 1 && previewLevel <= maxSkillLevel ? previewLevel : 1;

  const accentColor = activeClass?.accentColor || '#0F766E';
  const bannerUrl = resolveMediaUrl(activeClass?.bannerUrl);
  const artworkUrl = resolveMediaUrl(activeClass?.artworkUrl);

  const combatBars = [
    { key: 'attack', label: lang === 'vi' ? 'TẤN CÔNG' : 'ATTACK', value: activeClass?.stats?.attack ?? 70 },
    { key: 'defense', label: lang === 'vi' ? 'PHÒNG THỦ' : 'DEFENSE', value: activeClass?.stats?.defense ?? 70 },
    { key: 'mobility', label: lang === 'vi' ? 'CƠ ĐỘNG' : 'MOBILITY', value: activeClass?.stats?.mobility ?? 70 },
    { key: 'control', label: lang === 'vi' ? 'KHỐNG CHẾ' : 'CONTROL', value: activeClass?.stats?.control ?? 70 },
  ];

  const renderSkillMedia = () => {
    const rawUrl = activeSkill?.clipUrl || '';
    const clipType = activeSkill?.clipType || 'NONE';

    if (!rawUrl || clipType === 'NONE') {
      return (
        <div className="flex aspect-video w-full flex-col items-center justify-center border border-zinc-800 bg-[#141416] p-6 text-center">
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-400">
            [NO SKILL PREVIEW CLIP]
          </div>
          <p className="mt-1 max-w-md font-mono text-[11px] text-zinc-500">
            {lang === 'vi'
              ? 'Kỹ năng này chưa gắn video minh họa. Quản trị viên có thể tải lên file .mp4/.webm hoặc gắn link YouTube trong trình chỉnh sửa.'
              : 'No preview clip attached yet. Admins can upload .mp4/.webm or attach a YouTube URL in the editor.'}
          </p>
        </div>
      );
    }

    if (isLocalVideoFile(rawUrl, clipType)) {
      const videoSrc = resolveMediaUrl(rawUrl);
      return (
        <div className="aspect-video w-full overflow-hidden border border-zinc-700 bg-black">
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
        <div className="aspect-video w-full overflow-hidden border border-zinc-700 bg-black">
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
      <div className="flex aspect-video w-full items-center justify-center border border-zinc-800 bg-[#141416] p-4 font-mono text-xs text-amber-400">
        [INVALID MEDIA URL // {rawUrl}]
      </div>
    );
  };

  return (
    <section className="border-2 border-border-strong bg-[#141416] text-white">
      {/* Header khu vực Class Showcase */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-[#18181B] px-5 py-4">
        <div>
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            [CLASS ARCHIVE // COMBAT DOSSIER]
          </div>
          <h2 className="mt-0.5 text-lg font-extrabold uppercase tracking-tight text-white sm:text-xl">
            {lang === 'vi' ? 'RẠP CHIẾU HỆ PHÁI & BỘ KỸ NĂNG' : 'CLASS SHOWCASE & SKILL ARCHIVE'}
          </h2>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {activeClass && (
              <button
                type="button"
                onClick={() => onOpenEditClass?.(activeClass)}
                className="border border-amber-500 bg-[#141416] px-3 py-1.5 font-mono text-xs font-bold uppercase text-amber-400 transition-colors duration-150 hover:bg-amber-500 hover:text-[#141416]"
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

      {/* Thanh chọn Class */}
      {loading ? (
        <div className="p-8 font-mono text-xs uppercase text-zinc-400">
          [LOADING CLASS ARCHIVE...]
        </div>
      ) : !activeClass ? (
        <div className="p-8 font-mono text-xs uppercase text-zinc-400">
          [NO CLASS DATA FOUND]
        </div>
      ) : (
        <>
          <div className="flex flex-wrap border-b border-zinc-800 bg-[#141416]">
            {classes.map((cls) => {
              const isSelected = cls.code === activeClass.code;
              const clsAccent = cls.accentColor || '#0F766E';
              return (
                <button
                  key={cls.code}
                  type="button"
                  onClick={() => {
                    setSelectedCode(cls.code);
                    setSelectedSkillIndex(0);
                    setPreviewLevel(1);
                  }}
                  style={
                    isSelected
                      ? { borderBottomColor: clsAccent, color: '#FFFFFF', backgroundColor: '#18181B' }
                      : undefined
                  }
                  className={`border-b-2 border-r border-zinc-800 px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-colors duration-150 ${
                    isSelected ? '' : 'border-b-transparent text-zinc-400 hover:bg-[#18181B] hover:text-zinc-200'
                  }`}
                >
                  <span>[{cls.code}]</span>{' '}
                  <span className="font-sans font-semibold">{cls.name}</span>
                  {cls.isActive === false && (
                    <span className="ml-1.5 text-[10px] text-amber-400">[HIDDEN]</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Banner & Thông tin hồ sơ Class */}
          <div
            key={activeClass.code}
            className="animate-fade-slide-up border-b border-zinc-800"
          >
            <div className="relative overflow-hidden border-b border-zinc-800 bg-[#18181B]">
              {bannerUrl && (
                <img
                  src={bannerUrl}
                  alt={`${activeClass.name} Banner`}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-[#141416]/75" />

              <div className="relative z-10 grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
                {/* Cột Artwork */}
                <div className="lg:col-span-3">
                  <div
                    style={{ borderColor: accentColor }}
                    className="flex aspect-square w-full items-center justify-center overflow-hidden border-2 bg-[#141416]"
                  >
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
                        <div className="mt-1 text-[11px] uppercase text-zinc-500">
                          [NO ARTWORK]
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cột Tiểu sử & Chỉ số gốc */}
                <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span
                        style={{ backgroundColor: accentColor, borderColor: accentColor }}
                        className="border px-2.5 py-0.5 font-bold uppercase text-white"
                      >
                        [{activeClass.code}]
                      </span>
                      <span className="border border-zinc-700 bg-[#141416] px-2.5 py-0.5 text-zinc-300">
                        {activeClass.roleTag}
                      </span>
                      <span className="border border-zinc-700 bg-[#141416] px-2.5 py-0.5 text-zinc-400">
                        [{activeClass.versionTag || 'patch_1.0'}]
                      </span>
                    </div>

                    <h3 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl">
                      {activeClass.name}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                      {activeClass.lore}
                    </p>
                  </div>

                  {/* Chỉ số sinh tồn từ classes.yml */}
                  <div className="grid grid-cols-3 gap-2 border border-zinc-800 bg-[#141416] p-3 font-mono text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-zinc-500">MAX HP</div>
                      <div className="mt-0.5 font-bold text-emerald-400 tabular-nums">
                        {activeClass.maxHealth ?? 1000}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-zinc-500">
                        {activeClass.resourceType || 'RESOURCE'}
                      </div>
                      <div className="mt-0.5 font-bold text-sky-400 tabular-nums">
                        {activeClass.maxResource ?? 100}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-zinc-500">DIFFICULTY</div>
                      <div className="mt-0.5 font-bold text-amber-400 tabular-nums">
                        {activeClass.difficulty ?? 3} / 5
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cột Thanh chỉ số chiến đấu */}
                <div className="flex flex-col justify-center space-y-3 border border-zinc-800 bg-[#141416] p-4 lg:col-span-4">
                  <div className="border-b border-zinc-800 pb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    [COMBAT ATTRIBUTES // RADAR]
                  </div>
                  {combatBars.map((bar) => (
                    <div key={bar.key} className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="text-zinc-300">{bar.label}</span>
                        <span className="font-bold text-white tabular-nums">{bar.value}%</span>
                      </div>
                      <div className="h-2.5 w-full border border-zinc-700 bg-[#18181B]">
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

            {/* Rạp chiếu Kỹ năng & Chi tiết thông số */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Cột trái: Danh sách kỹ năng */}
              <div className="border-b border-zinc-800 bg-[#141416] lg:col-span-4 lg:border-b-0 lg:border-r">
                <div className="border-b border-zinc-800 bg-[#18181B] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  [SKILL TREE // {skills.length} {lang === 'vi' ? 'KỸ NĂNG' : 'SKILLS'}]
                </div>
                <div className="max-h-[540px] divide-y divide-zinc-800 overflow-y-auto">
                  {skills.map((sk, idx) => {
                    const isSkillActive = idx === safeSkillIndex;
                    const hasClip = Boolean(sk.clipUrl && sk.clipType !== 'NONE');
                    return (
                      <button
                        key={sk.skillId || `${sk.name}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedSkillIndex(idx);
                          setPreviewLevel(1);
                        }}
                        style={isSkillActive ? { borderLeftColor: accentColor } : undefined}
                        className={`w-full border-l-4 px-4 py-3 text-left transition-colors duration-150 ${
                          isSkillActive
                            ? 'bg-[#18181B] text-white'
                            : 'border-l-transparent text-zinc-400 hover:bg-[#18181B]/60 hover:text-zinc-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className={sk.isPassive ? 'text-amber-400' : 'text-emerald-400'}>
                            {sk.isPassive ? '[PASSIVE]' : '[ACTIVE]'} • LV.{sk.requiredPlayerLevel || 1}+
                          </span>
                          <div className="flex items-center gap-1.5">
                            {hasClip && (
                              <span className="border border-zinc-600 px-1.5 py-0.2 text-[10px] text-zinc-300">
                                [CLIP]
                              </span>
                            )}
                            <span className="text-zinc-500 tabular-nums">
                              MAX {sk.maxLevel || 1}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1 text-sm font-bold text-white">{sk.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cột phải: Màn hình chiếu Clip + Thông số chi tiết */}
              <div className="space-y-4 bg-[#18181B] p-5 lg:col-span-8">
                {activeSkill ? (
                  <>
                    {/* Trình phát clip */}
                    {renderSkillMedia()}

                    {/* Tiêu đề & Thanh chọn cấp độ xem trước */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                          <span
                            style={{ backgroundColor: accentColor }}
                            className="px-2 py-0.5 font-bold uppercase text-white"
                          >
                            {activeSkill.isPassive ? '[PASSIVE]' : '[ACTIVE]'}
                          </span>
                          <span className="text-zinc-400">
                            {lang === 'vi'
                              ? `YÊU CẦU CẤP ${activeSkill.requiredPlayerLevel || 1}`
                              : `REQ LV.${activeSkill.requiredPlayerLevel || 1}`}
                          </span>
                          {activeSkill.skillId && (
                            <span className="text-zinc-500">[{activeSkill.skillId}]</span>
                          )}
                        </div>
                        <h4 className="mt-1 text-xl font-extrabold text-white">
                          {activeSkill.name}
                        </h4>
                      </div>

                      {/* Nút chọn cấp độ kỹ năng */}
                      {maxSkillLevel > 1 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="mr-1 font-mono text-[11px] uppercase text-zinc-400">
                            {lang === 'vi' ? 'CẤP:' : 'LV:'}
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
                                  : 'border-zinc-700 bg-[#141416] text-zinc-400 hover:text-white'
                              }`}
                            >
                              {lv}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Bảng chỉ số tại cấp đang chọn */}
                    <div className="grid grid-cols-3 gap-2 border border-zinc-800 bg-[#141416] p-3 font-mono text-xs">
                      <div>
                        <div className="text-[10px] uppercase text-zinc-500">
                          {lang === 'vi' ? 'SÁT THƯƠNG VŨ KHÍ' : 'WEAPON DMG'}
                        </div>
                        <div className="mt-0.5 font-bold text-rose-400 tabular-nums">
                          {getMetricAtLevel(activeSkill.weaponDamagePct, safePreviewLevel)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-500">
                          {lang === 'vi' ? 'HỒI CHIÊU' : 'COOLDOWN'}
                        </div>
                        <div className="mt-0.5 font-bold text-amber-400 tabular-nums">
                          {getMetricAtLevel(activeSkill.cooldown, safePreviewLevel)}s
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-500">
                          {lang === 'vi'
                            ? `TIÊU HAO (${activeClass.resourceType || 'RESOURCE'})`
                            : `COST (${activeClass.resourceType || 'RESOURCE'})`}
                        </div>
                        <div className="mt-0.5 font-bold text-sky-400 tabular-nums">
                          {getMetricAtLevel(activeSkill.resourceCost, safePreviewLevel)}
                        </div>
                      </div>
                    </div>

                    {/* Điều kiện kỹ năng tiên quyết */}
                    {Array.isArray(activeSkill.requiredSkills) && activeSkill.requiredSkills.length > 0 && (
                      <div className="border border-zinc-800 bg-[#141416] px-3 py-2 font-mono text-xs text-zinc-300">
                        <span className="font-bold text-amber-400">[PREREQUISITES] </span>
                        {activeSkill.requiredSkills
                          .map((req) => `${req.skillName || req.skillId} (Lv.${req.level})`)
                          .join(' + ')}
                      </div>
                    )}

                    {/* Mô tả tổng quan & chi tiết cấp độ */}
                    <div className="space-y-2 text-sm leading-relaxed text-zinc-300">
                      <p>{activeSkill.description}</p>
                      {Array.isArray(activeSkill.levelDescriptions) &&
                        activeSkill.levelDescriptions[safePreviewLevel - 1] && (
                          <div
                            style={{ borderLeftColor: accentColor }}
                            className="border-l-2 bg-[#141416] px-3 py-2 font-mono text-xs text-zinc-200"
                          >
                            {activeSkill.levelDescriptions[safePreviewLevel - 1]}
                          </div>
                        )}
                    </div>

                    {/* Nội tại cộng chỉ số (passiveBonuses) */}
                    {Array.isArray(activeSkill.passiveBonuses) && activeSkill.passiveBonuses.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {activeSkill.passiveBonuses.map((bonus, bIdx) => {
                          const val =
                            Number(bonus.base || 0) +
                            Number(bonus.perLevel || 0) * (safePreviewLevel - 1);
                          return (
                            <div
                              key={`${bonus.statName}-${bIdx}`}
                              className="flex items-center justify-between border border-zinc-800 bg-[#141416] px-3 py-2 font-mono text-xs"
                            >
                              <span className="text-zinc-400">{bonus.statName}</span>
                              <span className="font-bold text-emerald-400 tabular-nums">
                                +{val}
                                {bonus.unit || ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Biến thể cơ chế / Nguyên tố / Dung hợp (subMechanics) */}
                    {Array.isArray(activeSkill.subMechanics) && activeSkill.subMechanics.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                          [SUB-MECHANICS & VARIANTS // {activeSkill.subMechanics.length}]
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {activeSkill.subMechanics.map((sub, sIdx) => (
                            <div
                              key={sub.code || `${sub.name}-${sIdx}`}
                              className="border border-zinc-800 bg-[#141416] p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px]">
                                <span style={{ color: accentColor }} className="font-bold uppercase">
                                  {sub.tag ? `[${sub.tag}]` : '[VARIANT]'}
                                </span>
                                {sub.recipe && (
                                  <span className="border border-zinc-700 px-1.5 py-0.2 text-[10px] text-zinc-300">
                                    {sub.recipe}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-xs font-bold uppercase text-white">
                                {sub.name}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                                {sub.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 text-center font-mono text-xs text-zinc-500">
                    [SELECT A SKILL TO INSPECT]
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}