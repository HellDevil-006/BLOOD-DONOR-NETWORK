'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DonationHistoryResponse, DonationRecordSummary } from '@blood-donor/shared';
import { Award, Droplet, FileCheck2, Printer, X } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function DonationsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [hospitalName, setHospitalName] = useState('');
  const [donatedAt, setDonatedAt] = useState(new Date().toISOString().slice(0, 10));
  const [units, setUnits] = useState(1);
  const [selectedCert, setSelectedCert] = useState<DonationRecordSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: ['my-donations'],
    queryFn: () => apiFetch<DonationHistoryResponse>('/donations/me'),
    enabled: Boolean(user),
  });

  const recordMutation = useMutation({
    mutationFn: () =>
      apiFetch<DonationRecordSummary>('/donations', {
        method: 'POST',
        body: JSON.stringify({
          hospitalName: hospitalName || 'Voluntary Blood Center',
          donatedAt,
          units: Number(units),
        }),
      }),
    onSuccess: (created) => {
      setError(null);
      setHospitalName('');
      setSelectedCert(created);
      queryClient.invalidateQueries({ queryKey: ['my-donations'] });
      queryClient.invalidateQueries({ queryKey: ['donor-profile'] });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Failed to record donation');
    },
  });

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to view Donations & Badges</h1>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const data = historyQuery.data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Donation History & Certificates</h1>
          <p className="text-sm text-slate-600">
            Track your life-saving donations, unlock milestone badges, and download certificates.
          </p>
        </div>
        <div className="flex gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-center">
            <div className="text-xl font-extrabold text-red-600">{data?.totalDonations ?? 0}</div>
            <div className="text-[11px] font-medium text-slate-500">Donations</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-center">
            <div className="text-xl font-extrabold text-emerald-600">
              {(data?.totalUnits ?? 0) * 3}
            </div>
            <div className="text-[11px] font-medium text-slate-500">Lives Impacted</div>
          </div>
        </div>
      </div>

      {/* Milestone Badges */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900">Donor Badges</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data?.badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 transition ${
                badge.earned
                  ? 'border-amber-200 bg-amber-50/70 shadow-sm'
                  : 'border-slate-200 bg-white opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <Award
                  className={`h-7 w-7 ${badge.earned ? 'text-amber-600' : 'text-slate-400'}`}
                />
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    badge.earned
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {badge.earned ? 'Unlocked' : `${badge.threshold}+ needed`}
                </span>
              </div>
              <h3 className="mt-3 font-bold text-slate-900">{badge.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{badge.description}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        {/* Record a Donation */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Record a Completed Donation</h2>
          <p className="mt-1 text-xs text-slate-500">
            Automatically updates your 90-day recovery eligibility and generates your certificate.
          </p>

          {error && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              recordMutation.mutate();
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Hospital / Camp Name
              </label>
              <input
                type="text"
                required
                placeholder="AIIMS Blood Bank"
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">Date</label>
                <input
                  type="date"
                  required
                  value={donatedAt}
                  onChange={(e) => setDonatedAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Units</label>
                <input
                  type="number"
                  min={1}
                  max={3}
                  value={units}
                  onChange={(e) => setUnits(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={recordMutation.isPending}
              className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              {recordMutation.isPending ? 'Recording...' : 'Save & Generate Certificate'}
            </button>
          </form>
        </section>

        {/* Past Donations List */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Your Donation Timeline</h2>
          <div className="mt-4 space-y-3">
            {historyQuery.isLoading && (
              <p className="text-sm text-slate-500">Loading donation history...</p>
            )}
            {!historyQuery.isLoading && (data?.donations.length ?? 0) === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                No donations recorded yet. Record your first donation to earn your certificate!
              </p>
            )}

            {data?.donations.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-600">
                    <Droplet className="h-5 w-5 fill-current" />
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.hospitalName || 'Voluntary Blood Center'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(item.donatedAt).toLocaleDateString()} &middot; {item.units} unit(s)
                      {item.bloodGroup ? ` · ${item.bloodGroup}` : ''}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCert(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <FileCheck2 className="h-3.5 w-3.5 text-red-600" /> View Certificate
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Printable Certificate Modal */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="relative w-full max-w-2xl rounded-2xl border-4 border-red-600 bg-white p-8 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedCert(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 print:hidden"
              aria-label="Close certificate"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="border-2 border-dashed border-red-200 p-6 text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-red-600">
                Blood Donor Network &middot; Certificate of Appreciation
              </div>
              <h2 className="mt-3 text-3xl font-extrabold text-slate-900">Lifesaver Award</h2>
              <p className="mt-4 text-sm text-slate-600">This certificate is proudly presented to</p>
              <div className="mt-2 text-2xl font-bold text-red-700">{selectedCert.donorName}</div>
              <p className="mt-3 text-sm text-slate-600">
                in grateful recognition of donating{' '}
                <strong>{selectedCert.units} unit(s)</strong> of life-saving blood
                {selectedCert.bloodGroup ? ` (${selectedCert.bloodGroup})` : ''} at{' '}
                <strong>{selectedCert.hospitalName || 'Voluntary Blood Center'}</strong> on{' '}
                <strong>{new Date(selectedCert.donatedAt).toLocaleDateString()}</strong>.
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>Certificate ID: {selectedCert.id.slice(0, 8).toUpperCase()}</span>
                <span>BloodNetwork Verified</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
