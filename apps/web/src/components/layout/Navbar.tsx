'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Droplet, Globe, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useI18n } from '@/lib/i18n-context';
import { NotificationBell } from './NotificationBell';

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);

  const navLinks = [
    { href: '/requests', label: t('navRequests') },
    { href: '/donors/search', label: t('navFindDonors') },
    { href: '/inventory', label: t('navInventory') },
    { href: '/camps', label: t('navCamps') },
    ...(user ? [{ href: '/donor', label: t('navDonorDashboard') }] : []),
    ...(user?.role === 'ADMIN' ? [{ href: '/admin', label: t('navAdmin') }] : []),
  ];

  const toggleLocale = () => setLocale(locale === 'en' ? 'hi' : 'en');

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
            <Droplet className="h-5 w-5 fill-current" />
          </span>
          <span className="text-lg tracking-tight">
            Blood<span className="text-red-600">Network</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex">
          {navLinks.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors ${
                  active ? 'text-red-600' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Switch Language (English / Hindi)"
          >
            <Globe className="h-3.5 w-3.5" />
            {locale === 'en' ? 'हिं' : 'EN'}
          </button>

          <NotificationBell />

          <Link
            href="/requests/new"
            className="rounded-lg bg-red-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
          >
            {t('btnRequestBlood')}
          </Link>

          {user ? (
            <div className="flex items-center gap-2 pl-1">
              <span className="text-xs font-medium text-slate-600">{user.name}</span>
              <button
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title={t('btnLogout')}
              >
                <LogOut className="h-3.5 w-3.5" />
                {t('btnLogout')}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('btnSignIn')}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleLocale}
            className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
          >
            {locale === 'en' ? 'हिं' : 'EN'}
          </button>
          <NotificationBell />
          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-slate-700"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/requests/new"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-red-600 px-3.5 py-2 text-center text-sm font-semibold text-white"
            >
              {t('btnRequestBlood')}
            </Link>
            {user ? (
              <button
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700"
              >
                {t('btnLogout')} ({user.name})
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-center text-sm font-medium text-slate-700"
              >
                {t('btnSignIn')}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
