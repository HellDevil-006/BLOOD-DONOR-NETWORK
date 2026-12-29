'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminStatsSummary,
  AdminUserSummary,
  BloodRequestSummary,
  HospitalSummary,
} from '@blood-donor/shared';
import { BadgeCheck, ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function AdminDashboardPage() {
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';

  const statsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => apiFetch<AdminStatsSummary>('/admin/stats'),
    enabled: Boolean(isAdmin),
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch<AdminUserSummary[]>('/admin/users'),
    enabled: Boolean(isAdmin),
  });

  const hospitalsQuery = useQuery({
    queryKey: ['admin-hospitals'],
    queryFn: () => apiFetch<HospitalSummary[]>('/hospitals'),
    enabled: Boolean(isAdmin),
  });

  const requestsQuery = useQuery({
    queryKey: ['admin-requests'],
    queryFn: () => apiFetch<BloodRequestSummary[]>('/requests?status=OPEN'),
    enabled: Boolean(isAdmin),
  });

  const verifyUserMutation = useMutation({
    mutationFn: ({ id, isVerified }: { id: string; isVerified: boolean }) =>
      apiFetch(`/admin/users/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  const verifyHospitalMutation = useMutation({
    mutationFn: ({ id, isVerified }: { id: string; isVerified: boolean }) =>
      apiFetch(`/admin/hospitals/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hospitals'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  const closeRequestMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'CANCELLED' }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-requests'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  if (isLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-500">Loading...</div>;
  }

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Admin Access Required</h1>
        <p className="mt-2 text-sm text-slate-600">
          Only verified Admin accounts can view moderation & verification tools. (Demo Admin phone:
          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono">+919810000099</code>)
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const stats = statsQuery.data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex items-center gap-2 text-red-600">
        <ShieldCheck className="h-5 w-5" />
        <span className="text-xs font-bold uppercase tracking-wide">Moderation & Verification</span>
      </div>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">Admin Panel</h1>

      {/* Stats Grid */}
      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: 'Users', value: stats.totalUsers, sub: `${stats.verifiedUsers} verified` },
            { label: 'Donors', value: stats.totalDonors, sub: `${stats.availableDonors} available` },
            {
              label: 'Hospitals',
              value: stats.totalHospitals,
              sub: `${stats.verifiedHospitals} verified`,
            },
            {
              label: 'Requests',
              value: stats.openRequests,
              sub: `${stats.fulfilledRequests} fulfilled`,
            },
            { label: 'Donations', value: stats.totalDonations, sub: `${stats.upcomingCamps} camps` },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="text-xs font-medium text-slate-500">{card.label}</div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">{card.value}</div>
              <div className="text-xs text-slate-500">{card.sub}</div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* Users Verification */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Verify Users</h2>
          <div className="mt-4 space-y-2.5">
            {usersQuery.data?.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
              >
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    {u.name}
                    {u.isVerified && <BadgeCheck className="h-4 w-4 text-sky-600" />}
                  </div>
                  <div className="text-xs text-slate-500">
                    {u.phone} &middot; {u.role}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    verifyUserMutation.mutate({ id: u.id, isVerified: !u.isVerified })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    u.isVerified
                      ? 'border border-slate-300 bg-white text-slate-700'
                      : 'bg-sky-600 text-white hover:bg-sky-700'
                  }`}
                >
                  {u.isVerified ? 'Unverify' : 'Verify'}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Hospitals Verification & Request Moderation */}
        <div className="space-y-8">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Verify Hospitals / Blood Banks</h2>
            <div className="mt-4 space-y-2.5">
              {hospitalsQuery.data?.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      {h.name}
                      {h.isVerified && <BadgeCheck className="h-4 w-4 text-sky-600" />}
                    </div>
                    <div className="text-xs text-slate-500">
                      {h.city} &middot; {h.contactPhone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      verifyHospitalMutation.mutate({ id: h.id, isVerified: !h.isVerified })
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      h.isVerified
                        ? 'border border-slate-300 bg-white text-slate-700'
                        : 'bg-sky-600 text-white hover:bg-sky-700'
                    }`}
                  >
                    {h.isVerified ? 'Revoke' : 'Verify'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Moderate Open Blood Requests</h2>
            <div className="mt-4 space-y-2.5">
              {(requestsQuery.data?.length ?? 0) === 0 && (
                <p className="text-xs text-slate-500">No open requests to moderate.</p>
              )}
              {requestsQuery.data?.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {req.bloodGroup} &middot; {req.hospitalName}
                    </div>
                    <div className="text-xs text-slate-500">
                      By {req.requesterName} &middot; {req.city} ({req.urgency})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => closeRequestMutation.mutate(req.id)}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Close
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
