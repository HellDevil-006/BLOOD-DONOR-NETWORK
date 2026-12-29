'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CampSummary } from '@blood-donor/shared';
import { Calendar, CheckCircle2, MapPin, Plus, Users } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function CampsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [cityFilter, setCityFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [locationName, setLocationName] = useState('');
  const [city, setCity] = useState('New Delhi');
  const [date, setDate] = useState(new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16));
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const campsQuery = useQuery({
    queryKey: ['camps', cityFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (cityFilter.trim()) params.set('city', cityFilter.trim());
      return apiFetch<CampSummary[]>(`/camps?${params.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<CampSummary>('/camps', {
        method: 'POST',
        body: JSON.stringify({
          title,
          locationName,
          city,
          date: new Date(date).toISOString(),
          description: description || undefined,
        }),
      }),
    onSuccess: () => {
      setError(null);
      setShowCreate(false);
      setTitle('');
      setLocationName('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['camps'] });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Failed to create camp');
    },
  });

  const registerMutation = useMutation({
    mutationFn: (campId: string) => apiFetch(`/camps/${campId}/register`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['camps'] });
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Blood Donation Camps</h1>
          <p className="text-sm text-slate-600">
            Upcoming community, college, and hospital blood drives near you.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
          >
            <Plus className="h-4 w-4" /> Organize Camp
          </button>
        ) : (
          <Link
            href="/login"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
          >
            Sign In to Register / Organize
          </Link>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {showCreate && user && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2"
        >
          <h2 className="sm:col-span-2 text-lg font-semibold text-slate-900">
            Organize a Blood Donation Camp
          </h2>
          <input
            type="text"
            required
            placeholder="Camp Title (e.g. Community Blood Drive)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Venue / Address"
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="datetime-local"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Description, timing, eligibility instructions..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="sm:col-span-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            {createMutation.isPending ? 'Publishing Camp...' : 'Publish Camp'}
          </button>
        </form>
      )}

      <div className="mt-6">
        <input
          type="text"
          placeholder="Filter camps by city..."
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
        />
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {campsQuery.isLoading && <p className="text-sm text-slate-500">Loading camps...</p>}
        {!campsQuery.isLoading && (campsQuery.data?.length ?? 0) === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No upcoming blood donation camps found.
          </div>
        )}

        {campsQuery.data?.map((camp) => (
          <div
            key={camp.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-bold text-slate-900">{camp.title}</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                  <Users className="h-3.5 w-3.5" /> {camp.registeredCount} going
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Organized by {camp.organizerName}</p>
              {camp.description && (
                <p className="mt-3 text-sm text-slate-600">{camp.description}</p>
              )}
              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-red-500" />
                  {camp.locationName}, {camp.city}
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-red-500" />
                  {new Date(camp.date).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              {user ? (
                <button
                  type="button"
                  onClick={() => registerMutation.mutate(camp.id)}
                  disabled={registerMutation.isPending}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    camp.isRegistered
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                >
                  {camp.isRegistered ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Registered (Click to Cancel)
                    </>
                  ) : (
                    'Register / RSVP Now'
                  )}
                </button>
              ) : (
                <Link
                  href="/login"
                  className="block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sign In to RSVP
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
