'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BLOOD_GROUPS, BloodRequestSummary, REQUEST_STATUSES } from '@blood-donor/shared';
import { Plus, MapPin, Clock } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const URGENCY_BADGE: Record<string, string> = {
  CRITICAL: 'bg-red-600 text-white',
  HIGH: 'bg-orange-100 text-orange-800',
  MEDIUM: 'bg-amber-100 text-amber-800',
  LOW: 'bg-slate-100 text-slate-700',
};

export default function RequestsListPage() {
  const [bloodGroup, setBloodGroup] = useState<string>('');
  const [status, setStatus] = useState<string>('OPEN');
  const [city, setCity] = useState<string>('');

  const requestsQuery = useQuery({
    queryKey: ['requests', bloodGroup, status, city],
    queryFn: () => {
      const params = new URLSearchParams();
      if (bloodGroup) params.set('bloodGroup', bloodGroup);
      if (status) params.set('status', status);
      if (city.trim()) params.set('city', city.trim());
      return apiFetch<BloodRequestSummary[]>(`/requests?${params.toString()}`);
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Blood Requests</h1>
          <p className="text-sm text-slate-600">
            Active emergency and scheduled blood requests across the network.
          </p>
        </div>
        <Link
          href="/requests/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
        >
          <Plus className="h-4 w-4" /> Create Request
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-slate-600">Blood Group</label>
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            {REQUEST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">City</label>
          <input
            type="text"
            placeholder="Filter by city..."
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Results */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {requestsQuery.isLoading && <p className="text-sm text-slate-500">Loading requests...</p>}
        {requestsQuery.isError && (
          <p className="text-sm text-red-600">
            Could not load requests. Ensure the API server is running.
          </p>
        )}
        {!requestsQuery.isLoading &&
          !requestsQuery.isError &&
          (requestsQuery.data?.length ?? 0) === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No blood requests match these filters.
            </div>
          )}

        {requestsQuery.data?.map((req) => (
          <Link
            key={req.id}
            href={`/requests/${req.id}`}
            className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-red-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-base font-extrabold text-red-700">
                  {req.bloodGroup}
                </span>
                <div>
                  <h2 className="font-semibold text-slate-900">{req.hospitalName}</h2>
                  <p className="text-xs text-slate-500">
                    {req.units} unit(s) needed &middot; Requested by {req.requesterName}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  URGENCY_BADGE[req.urgency] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {req.urgency}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" /> {req.city}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" /> Needed by{' '}
                {new Date(req.neededBy).toLocaleString()}
              </span>
              <span className="font-medium text-emerald-700">
                {req.acceptedCount ?? 0} accepted / {req.matchedCount ?? 0} notified
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
