import { useMemo, useState } from 'react';
import { useLanguage } from '../../../hooks/useLanguage';
import { resolveMediaUrl } from '../../../api/services/content.api';
import { formatDateTime } from '../../../utils/date.util';

const CATEGORY_TABS = ['ALL', 'UPDATE', 'EVENT', 'BALANCE', 'MAINTENANCE'];

const CATEGORY_BADGE_CLASS = {
  UPDATE: 'border-accent-emerald bg-accent-emerald text-white',
  EVENT: 'border-accent-amber bg-accent-amber text-white',
  BALANCE: 'border-sky-700 bg-sky-700 text-white',
  MAINTENANCE: 'border-accent-crimson bg-accent-crimson text-white',
};

export default function UpdateFeedSection({
  posts = [],
  loading = false,
  isAdmin = false,
  onSelectPost,
  onOpenCreatePost,
  onOpenEditPost,
  onDeletePost,
}) {
  const { lang } = useLanguage();
  const [activeCategory, setActiveCategory] = useState('ALL');

  const filteredPosts = useMemo(() => {
    if (activeCategory === 'ALL') return posts;
    return posts.filter((p) => (p.category || 'UPDATE').toUpperCase() === activeCategory);
  }, [posts, activeCategory]);

  return (
    <section className="border-2 border-border-strong bg-surface">
      {/* Header + Bộ lọc */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border-strong bg-subheader px-5 py-4">
        <div>
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-accent-emerald">
            [SERVER DISPATCH // PATCH NOTES & EVENTS]
          </div>
          <h2 className="mt-0.5 text-lg font-extrabold uppercase tracking-tight text-ink-primary sm:text-xl">
            {lang === 'vi' ? 'NHẬT KÝ CẬP NHẬT & SỰ KIỆN' : 'UPDATE FEED & PATCH NOTES'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap border border-border-strong bg-canvas">
            {CATEGORY_TABS.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`border-r border-border-strong px-3 py-1.5 font-mono text-[11px] font-bold uppercase last:border-r-0 transition-colors duration-150 ${
                    active
                      ? 'bg-ink-primary text-white'
                      : 'text-ink-secondary hover:bg-surface hover:text-ink-primary'
                  }`}
                >
                  [{cat}]
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onOpenCreatePost?.()}
              className="border border-border-strong bg-accent-emerald px-3 py-1.5 font-mono text-xs font-bold uppercase text-white transition-colors duration-150 hover:opacity-90"
            >
              {lang === 'vi' ? '[+ ĐĂNG BÀI MỚI]' : '[+ NEW POST]'}
            </button>
          )}
        </div>
      </div>

      {/* Lưới bài viết */}
      {loading ? (
        <div className="p-8 font-mono text-xs uppercase text-ink-secondary">
          [LOADING SERVER DISPATCHES...]
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-8 text-center font-mono text-xs uppercase text-ink-secondary">
          {lang === 'vi'
            ? '[CHƯA CÓ BÀI VIẾT NÀO TRONG MỤC NÀY]'
            : '[NO DISPATCHES IN THIS CATEGORY]'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredPosts.map((post) => {
            const category = (post.category || 'UPDATE').toUpperCase();
            const badgeStyle = CATEGORY_BADGE_CLASS[category] || CATEGORY_BADGE_CLASS.UPDATE;
            const coverSrc = resolveMediaUrl(post.coverImage);

            return (
              <article
                key={post._id || post.id}
                className="group flex flex-col justify-between border border-border-strong bg-canvas transition-colors duration-150 hover:bg-surface"
              >
                <div>
                  {/* Ảnh bìa zoom mượt khi hover */}
                  <div
                    onClick={() => onSelectPost?.(post)}
                    className="relative aspect-[16/9] w-full cursor-pointer overflow-hidden border-b border-border-strong bg-[#18181B]"
                  >
                    {coverSrc ? (
                      <img
                        src={coverSrc}
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase text-zinc-500">
                        [{category} // {post.versionTag || 'PATCH 1.0'}]
                      </div>
                    )}

                    <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase">
                      <span className={`border px-2 py-0.5 ${badgeStyle}`}>
                        [{category}]
                      </span>
                      {post.isPinned && (
                        <span className="border border-border-strong bg-ink-primary px-2 py-0.5 text-amber-300">
                          [PINNED]
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Nội dung thẻ */}
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-secondary">
                      <span>[{post.versionTag || 'Patch 1.0'}]</span>
                      <span className="tabular-nums">
                        {post.createdAt ? formatDateTime(post.createdAt) : ''}
                      </span>
                    </div>

                    <h3
                      onClick={() => onSelectPost?.(post)}
                      className="mt-1.5 cursor-pointer text-base font-extrabold leading-snug text-ink-primary group-hover:text-accent-emerald"
                    >
                      {post.title}
                    </h3>

                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink-secondary">
                      {post.summary}
                    </p>
                  </div>
                </div>

                {/* Footer thẻ */}
                <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-surface px-4 py-2.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => onSelectPost?.(post)}
                    className="font-bold uppercase text-accent-emerald hover:underline"
                  >
                    {lang === 'vi' ? '[ĐỌC CHI TIẾT >]' : '[READ MORE >]'}
                  </button>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenEditPost?.(post)}
                        className="border border-border-strong bg-canvas px-2 py-0.5 font-bold uppercase text-ink-primary hover:bg-ink-primary hover:text-white"
                      >
                        {lang === 'vi' ? '[SỬA]' : '[EDIT]'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePost?.(post)}
                        className="border border-accent-crimson bg-canvas px-2 py-0.5 font-bold uppercase text-accent-crimson hover:bg-accent-crimson hover:text-white"
                      >
                        {lang === 'vi' ? '[XÓA]' : '[DEL]'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}