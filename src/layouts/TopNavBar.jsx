import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { PRIMARY_NAV_ITEMS } from '../config/navigation';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

export default function TopNavBar() {
  const { user, isAuthenticated, checkRole, logout } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleItems = PRIMARY_NAV_ITEMS.filter((item) => checkRole(item.minRole));

  return (
    <header className="w-full border-b border-border-strong bg-surface">
      <div className="mx-auto flex min-h-[52px] max-w-[1360px] items-center justify-between gap-2 px-3 sm:px-4">
        {/* Left: Brand & Desktop Tabs */}
        <div className="flex min-h-[52px] items-center gap-4 lg:gap-6">
          <Link
            to="/market"
            onClick={() => setMobileMenuOpen(false)}
            className="shrink-0 font-mono text-xs font-bold tracking-tight text-ink-primary sm:text-sm"
          >
            RPGCORE <span className="text-accent-amber">//</span> PORTAL
          </Link>

          <nav className="hidden min-h-[52px] items-center md:flex">
            {visibleItems.map((item) => (
              <NavLink
                key={item.key}
                to={item.path}
                className={({ isActive }) =>
                  [
                    'flex min-h-[52px] items-center border-x border-transparent px-3 text-xs font-semibold tracking-wide transition-colors lg:px-3.5',
                    isActive
                      ? 'border-x-border-strong bg-subheader text-amber-400'
                      : 'text-ink-secondary hover:bg-canvas hover:text-ink-primary',
                  ].join(' ')
                }
              >
                {item.label[lang]}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Right: Language Switcher, Identity & Mobile Drawer Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={toggleLanguage}
            className="border border-border-strong bg-canvas px-2 py-1 font-mono text-[11px] font-semibold text-ink-primary hover:bg-subheader sm:px-2.5 sm:text-xs"
          >
            [{lang === 'vi' ? 'VI | en' : 'vi | EN'}]
          </button>

          {isAuthenticated ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="max-w-[135px] truncate border border-border-subtle bg-canvas px-2 py-1 font-mono text-[11px] text-ink-primary sm:max-w-none sm:px-2.5 sm:text-xs">
                <span>{user.username}</span>
                {user.isVip && (
                  <span className="ml-1.5 hidden font-semibold text-accent-amber sm:inline">
                    [VIP]
                  </span>
                )}
                {user.role && user.role !== 'USER' && (
                  <span className="ml-1.5 hidden font-semibold text-accent-emerald sm:inline">
                    [{user.role}]
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={logout}
                className="border border-border-strong bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-accent-crimson hover:bg-subheader sm:px-2.5 sm:text-xs"
              >
                {lang === 'vi' ? 'THOÁT' : 'LOGOUT'}
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="border border-amber-500 bg-amber-500 px-2.5 py-1 font-mono text-[11px] font-bold text-[#141210] hover:bg-amber-400 sm:px-3 sm:text-xs"
            >
              {lang === 'vi' ? 'ĐĂNG NHẬP' : 'LOGIN'}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle Navigation"
            className="border border-border-strong bg-canvas px-2 py-1 font-mono text-[11px] font-bold text-amber-400 hover:bg-subheader md:hidden"
          >
            {mobileMenuOpen ? '[X]' : '[MENU]'}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Nav */}
      {mobileMenuOpen && (
        <nav className="border-t border-border-strong bg-canvas px-3 py-2 md:hidden">
          <div className="flex flex-col gap-1">
            {visibleItems.map((item) => (
              <NavLink
                key={item.key}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  [
                    'border px-3 py-2 font-mono text-xs font-bold uppercase tracking-wide transition-colors',
                    isActive
                      ? 'border-amber-500 bg-subheader text-amber-400'
                      : 'border-border-subtle bg-surface text-ink-secondary hover:text-ink-primary',
                  ].join(' ')
                }
              >
                ▸ {item.label[lang]}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}