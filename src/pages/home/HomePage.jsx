import { useEffect, useState } from 'react';
import { contentApi } from '../../api/services/content.api';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import ConfirmModal from '../../components/ui/ConfirmModal';
import HeroBannerSection from './components/HeroBannerSection';
import ClassShowcaseSection from './components/ClassShowcaseSection';
import UpdateFeedSection from './components/UpdateFeedSection';
import PostDetailModal from './components/PostDetailModal';

function normalizeList(res, fallbackKey) {
  const raw = res?.data ?? res;
  if (Array.isArray(raw)) return raw;
  if (fallbackKey && Array.isArray(raw?.[fallbackKey])) return raw[fallbackKey];
  if (Array.isArray(raw?.items)) return raw.items;
  return [];
}

export default function HomePage() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN';

  const [classes, setClasses] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [classesReloadKey, setClassesReloadKey] = useState(0);
  const [postsReloadKey, setPostsReloadKey] = useState(0);

  const [selectedPost, setSelectedPost] = useState(null);
  const [editingClass, setEditingClass] = useState(null);
  const [creatingClass, setCreatingClass] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [creatingPost, setCreatingPost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(null);

  useEffect(() => {
    let cancelled = false;

    contentApi
      .getClasses(isAdmin ? { includeInactive: true } : undefined)
      .then((res) => {
        if (!cancelled) {
          setClasses(normalizeList(res, 'classes'));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClasses([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingClasses(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, classesReloadKey]);

  useEffect(() => {
    let cancelled = false;

    contentApi
      .getPosts()
      .then((res) => {
        if (!cancelled) {
          setPosts(normalizeList(res, 'posts'));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPosts([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingPosts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [postsReloadKey]);

  const reloadPosts = () => {
    setLoadingPosts(true);
    setPostsReloadKey((prev) => prev + 1);
  };

  const handleConfirmDeletePost = async () => {
    if (!deletingPost) return;
    const postId = deletingPost._id || deletingPost.id;
    try {
      await contentApi.deletePost(postId);
      setDeletingPost(null);
      reloadPosts();
    } catch {
      setDeletingPost(null);
    }
  };

  const featuredBannerUrl =
    posts.find((p) => p.coverImage)?.coverImage ||
    classes.find((c) => c.bannerUrl)?.bannerUrl ||
    '';

  const latestPatch = posts[0]?.versionTag || classes[0]?.versionTag || 'Patch 1.0';
  const showClassStudioPlaceholder = creatingClass || Boolean(editingClass);
  const showPostStudioPlaceholder = creatingPost || Boolean(editingPost);

  return (
    <div className="space-y-8">
      <HeroBannerSection
        featuredBannerUrl={featuredBannerUrl}
        classCount={classes.length || 7}
        latestPatch={latestPatch}
      />

      <ClassShowcaseSection
        classes={classes}
        loading={loadingClasses}
        isAdmin={isAdmin}
        onOpenCreateClass={() => setCreatingClass(true)}
        onOpenEditClass={(cls) => setEditingClass(cls)}
      />

      <UpdateFeedSection
        posts={posts}
        loading={loadingPosts}
        isAdmin={isAdmin}
        onSelectPost={(post) => setSelectedPost(post)}
        onOpenCreatePost={() => setCreatingPost(true)}
        onOpenEditPost={(post) => setEditingPost(post)}
        onDeletePost={(post) => setDeletingPost(post)}
      />

      <PostDetailModal post={selectedPost} onClose={() => setSelectedPost(null)} />

      {/* Khung chờ ClassEditorModal (sẽ thay bằng form upload đầy đủ ở bước kế tiếp) */}
      {showClassStudioPlaceholder && (
        <div
          onClick={() => {
            setCreatingClass(false);
            setEditingClass(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-slide-up w-full max-w-lg border-2 border-border-strong bg-surface p-5 text-ink-primary"
          >
            <div className="flex items-center justify-between border-b border-border-strong pb-2 font-mono text-xs font-bold uppercase">
              <span>
                {editingClass
                  ? `[ADMIN STUDIO // EDIT CLASS ${editingClass.code}]`
                  : '[ADMIN STUDIO // CREATE CLASS]'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCreatingClass(false);
                  setEditingClass(null);
                  setClassesReloadKey((prev) => prev + 1);
                }}
                className="border border-border-strong px-2 py-0.5 hover:bg-ink-primary hover:text-white"
              >
                [X]
              </button>
            </div>
            <p className="mt-3 font-mono text-xs text-ink-secondary">
              {lang === 'vi'
                ? 'Sẵn sàng tích hợp ClassEditorModal & trình upload media cục bộ.'
                : 'Ready to mount ClassEditorModal & local media uploader.'}
            </p>
          </div>
        </div>
      )}

      {/* Khung chờ PostComposerModal (sẽ thay bằng trình soạn bài đầy đủ ở bước kế tiếp) */}
      {showPostStudioPlaceholder && (
        <div
          onClick={() => {
            setCreatingPost(false);
            setEditingPost(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-slide-up w-full max-w-lg border-2 border-border-strong bg-surface p-5 text-ink-primary"
          >
            <div className="flex items-center justify-between border-b border-border-strong pb-2 font-mono text-xs font-bold uppercase">
              <span>
                {editingPost
                  ? `[ADMIN STUDIO // EDIT POST]`
                  : '[ADMIN STUDIO // NEW DISPATCH]'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCreatingPost(false);
                  setEditingPost(null);
                }}
                className="border border-border-strong px-2 py-0.5 hover:bg-ink-primary hover:text-white"
              >
                [X]
              </button>
            </div>
            <p className="mt-3 font-mono text-xs text-ink-secondary">
              {lang === 'vi'
                ? 'Sẵn sàng tích hợp PostComposerModal & upload ảnh bìa.'
                : 'Ready to mount PostComposerModal & cover image uploader.'}
            </p>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingPost)}
        title={lang === 'vi' ? 'XÁC NHẬN XÓA BÀI VIẾT' : 'CONFIRM DELETE POST'}
        message={
          deletingPost
            ? lang === 'vi'
              ? `Bạn có chắc muốn xóa bài viết "${deletingPost.title}"?`
              : `Are you sure you want to delete "${deletingPost.title}"?`
            : ''
        }
        onCancel={() => setDeletingPost(null)}
        onConfirm={handleConfirmDeletePost}
      />
    </div>
  );
}