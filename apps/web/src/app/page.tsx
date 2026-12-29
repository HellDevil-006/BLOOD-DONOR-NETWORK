'use client';

import Link from 'next/link';
import { BellRing, MapPin, ShieldCheck, HeartPulse, Building2, CalendarDays } from 'lucide-react';
import { BLOOD_GROUPS, COMPATIBLE_DONOR_MAP } from '@blood-donor/shared';
import { useI18n } from '@/lib/i18n-context';

export default function LandingPage() {
  const { t } = useI18n();

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-red-50 via-white to-slate-50 px-4 py-16 md:py-22">
        <div className="mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-red-100 px-3.5 py-1 text-xs font-semibold uppercase tracking-wide text-red-700">
            <HeartPulse className="h-4 w-4" /> {t('heroBadge')}
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
            {t('heroTitle1')}{' '}
            <span className="text-red-600">{t('heroTitle2')}</span> {t('heroTitle3')}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 sm:text-lg">
            {t('heroSubtitle')}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/requests/new"
              className="rounded-xl bg-red-600 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-red-700"
            >
              {t('ctaRequestBlood')}
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
            >
              {t('ctaBecomeDonor')}
            </Link>
            <Link
              href="/donors/search"
              className="rounded-xl border border-red-200 bg-red-50 px-6 py-3.5 text-base font-semibold text-red-700 transition hover:bg-red-100"
            >
              {t('ctaSearchDonors')}
            </Link>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-base font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Building2 className="h-4 w-4 text-red-600" /> {t('ctaBloodStock')}
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center text-2xl font-bold text-slate-900">How BloodNetwork Works</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-600">
              <MapPin className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">1. PostGIS Radius Search</h3>
            <p className="mt-2 text-sm text-slate-600">
              Filters compatible blood groups, checks the 90-day donation gap, and ranks nearest
              available donors.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <BellRing className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">2. Live Instant Alerts</h3>
            <p className="mt-2 text-sm text-slate-600">
              Compatible donors get real-time alerts and auto-escalation from 5 km up to 50 km if
              needed.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">3. Privacy-First Handoff</h3>
            <p className="mt-2 text-sm text-slate-600">
              Donor coordinates stay masked on public maps; direct phone numbers are shared only
              after acceptance.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <CalendarDays className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">4. Stock & Camps</h3>
            <p className="mt-2 text-sm text-slate-600">
              Check live hospital blood bank units, RSVP to nearby camps, and earn donation
              certificates.
            </p>
          </div>
        </div>
      </section>

      {/* Compatibility Matrix */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <h2 className="text-xl font-bold text-slate-900">Blood Group Compatibility Reference</h2>
          <p className="mt-1 text-sm text-slate-600">
            Used automatically by our matching engine whenever you search or post a request.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BLOOD_GROUPS.map((group) => (
              <div key={group} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-red-600">{group}</span>
                  <span className="text-xs font-medium text-slate-500">Recipient</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Can receive from:{' '}
                  <span className="font-semibold text-slate-800">
                    {COMPATIBLE_DONOR_MAP[group].join(', ')}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
