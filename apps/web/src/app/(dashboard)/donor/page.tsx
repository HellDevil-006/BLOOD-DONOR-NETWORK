'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BLOOD_GROUPS,
  BloodRequestSummary,
  DonorProfileResponse,
  GENDERS,
  ResponseStatus,
  upsertDonorProfileSchema,
} from '@blood-donor/shared';
import { CheckCircle2, Clock, LocateFixed, Mail, ShieldAlert } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

interface IncomingMatch {
  responseId: string;
  responseStatus: ResponseStatus;
  distanceKm: number | null;
  notifiedAt: string;
  request: BloodRequestSummary;
}

export default function DonorDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [gender, setGender] = useState<string>('MALE');
  const [weightKg, setWeightKg] = useState<string>('65');
  const [lastDonationDate, setLastDonationDate] = useState<string>('');
  const [isAvailable, setIsAvailable] = useState<boolean>(true);
  const [city, setCity] = useState<string>('New Delhi');
  const [latitude, setLatitude] = useState<string>('28.6139');
  const [longitude, setLongitude] = useState<string>('77.2090');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [alertEmail, setAlertEmail] = useState<string>('');
  const [emailSavedMsg, setEmailSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user?.email) {
      setAlertEmail(user.email);
    }
  }, [user?.email]);

  const emailMutation = useMutation({
    mutationFn: () =>
      apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ email: alertEmail.trim() || null }),
      }),
    onSuccess: () => {
      setEmailSavedMsg('Email alert address saved!');
    },
    onError: (err) => {
      setEmailSavedMsg(err instanceof ApiError ? err.message : 'Could not update email');
    },
  });

  const profileQuery = useQuery({
    queryKey: ['donor-profile'],
    queryFn: () => apiFetch<DonorProfileResponse>('/donors/me'),
    enabled: Boolean(user),
    retry: false,
  });

  const incomingQuery = useQuery({
    queryKey: ['incoming-requests'],
    queryFn: () => apiFetch<IncomingMatch[]>('/requests/incoming/me'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (profileQuery.data) {
      const p = profileQuery.data;
      setBloodGroup(p.bloodGroup);
      if (p.gender) setGender(p.gender);
      if (p.weightKg) setWeightKg(String(p.weightKg));
      if (p.lastDonationDate) setLastDonationDate(p.lastDonationDate.slice(0, 10));
      setIsAvailable(p.isAvailable);
      setCity(p.city);
      setLatitude(String(p.latitude));
      setLongitude(String(p.longitude));
    }
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = upsertDonorProfileSchema.parse({
        bloodGroup,
        gender,
        weightKg: weightKg ? Number(weightKg) : undefined,
        lastDonationDate: lastDonationDate || null,
        isAvailable,
        latitude: Number(latitude),
        longitude: Number(longitude),
        city,
      });
      return apiFetch<DonorProfileResponse>('/donors/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      setFormError(null);
      setSaveMessage('Donor profile updated successfully.');
      queryClient.invalidateQueries({ queryKey: ['donor-profile'] });
    },
    onError: (err: unknown) => {
      setSaveMessage(null);
      setFormError(err instanceof Error ? err.message : 'Failed to save donor profile');
    },
  });

  const respondMutation = useMutation({
    mutationFn: ({ requestId, status }: { requestId: string; status: 'ACCEPTED' | 'DECLINED' }) =>
      apiFetch(`/requests/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incoming-requests'] });
    },
  });

  function detectLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(pos.coords.latitude.toFixed(4));
      setLongitude(pos.coords.longitude.toFixed(4));
    });
  }

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to access Donor Dashboard</h1>
        <p className="mt-2 text-sm text-slate-600">
          Set your blood group, availability, and respond to emergency alerts near you.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In to Continue
        </Link>
      </div>
    );
  }

  const eligibility = profileQuery.data?.eligibility;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Donor Dashboard</h1>
          <p className="text-sm text-slate-600">Welcome, {user.name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/donations"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
          >
            History, Badges & Certificates
          </Link>
          {eligibility && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${
              eligibility.isEligible
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {eligibility.isEligible ? (
              <>
                <CheckCircle2 className="h-4 w-4" /> Eligible to donate now
              </>
            ) : (
              <>
                <Clock className="h-4 w-4" /> Recovery period: {eligibility.daysRemaining} day(s) left
              </>
            )}
          </div>
        )}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* Profile Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 rounded-xl border border-sky-100 bg-sky-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Mail className="h-4 w-4 text-sky-600" /> Free Email Emergency Alerts
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Add your email to receive instant emergency requests near you for free.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                emailMutation.mutate();
              }}
              className="mt-2.5 flex gap-2"
            >
              <input
                type="email"
                placeholder="yourname@gmail.com"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                disabled={emailMutation.isPending}
                className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                {emailMutation.isPending ? 'Saving...' : 'Save Email'}
              </button>
            </form>
            {emailSavedMsg && (
              <p className="mt-1.5 text-xs font-medium text-sky-800">{emailSavedMsg}</p>
            )}
          </div>

          <h2 className="text-lg font-semibold text-slate-900">Donor Profile & Availability</h2>
          <p className="mt-1 text-xs text-slate-500">
            Your exact coordinates are never shown publicly — only approximate distance.
          </p>

          {formError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}
          {saveMessage && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {saveMessage}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="mt-5 space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Blood Group</label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Weight (kg)</label>
                <input
                  type="number"
                  min={45}
                  max={250}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Last Donation Date
                </label>
                <input
                  type="date"
                  value={lastDonationDate}
                  onChange={(e) => setLastDonationDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Latitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Longitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={detectLocation}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline"
            >
              <LocateFixed className="h-3.5 w-3.5" /> Use my current GPS location
            </button>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">Available for Emergencies</div>
                <div className="text-xs text-slate-500">
                  Turn off when traveling or temporarily unable to donate
                </div>
              </div>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="h-5 w-5 accent-red-600"
              />
            </label>

            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Donor Profile'}
            </button>
          </form>
        </section>

        {/* Incoming Matched Requests */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Matched Emergency Requests</h2>
          <p className="mt-1 text-xs text-slate-500">
            Requests matching your blood group near your location.
          </p>

          {respondMutation.error instanceof ApiError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {respondMutation.error.message}
            </div>
          )}

          <div className="mt-5 space-y-4">
            {incomingQuery.isLoading && (
              <p className="text-sm text-slate-500">Checking matched requests...</p>
            )}
            {!incomingQuery.isLoading && (incomingQuery.data?.length ?? 0) === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                No active emergency alerts matched to your profile right now.
              </div>
            )}

            {incomingQuery.data?.map((item) => (
              <div
                key={item.responseId}
                className="rounded-xl border border-slate-200 p-4 transition hover:border-red-200"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-md bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                      {item.request.bloodGroup} &middot; {item.request.units} unit(s)
                    </span>
                    <h3 className="mt-1.5 font-semibold text-slate-900">
                      {item.request.hospitalName}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {item.request.address}, {item.request.city}
                      {item.distanceKm !== null ? ` · ~${item.distanceKm} km away` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {item.responseStatus}
                  </span>
                </div>

                {item.responseStatus === 'ACCEPTED' && item.request.requesterPhone && (
                  <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    <div>
                      Requester Contact: <strong>{item.request.requesterName}</strong>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 font-semibold">
                      <a
                        href={`tel:${item.request.requesterPhone}`}
                        className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-900 hover:bg-emerald-200"
                      >
                        Call {item.request.requesterPhone}
                      </a>
                      <a
                        href={`sms:${item.request.requesterPhone}?body=${encodeURIComponent(`Hi ${item.request.requesterName}, I accepted your ${item.request.bloodGroup} blood request for ${item.request.hospitalName}.`)}`}
                        className="rounded-md bg-sky-100 px-2 py-1 text-sky-800 hover:bg-sky-200"
                      >
                        Phone SMS
                      </a>
                      <a
                        href={`https://wa.me/${item.request.requesterPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${item.request.requesterName}, I accepted your ${item.request.bloodGroup} blood request for ${item.request.hospitalName}.`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md bg-green-100 px-2 py-1 text-green-800 hover:bg-green-200"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>
                )}

                {item.responseStatus === 'NOTIFIED' && (
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() =>
                        respondMutation.mutate({ requestId: item.request.id, status: 'ACCEPTED' })
                      }
                      disabled={respondMutation.isPending}
                      className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Accept & Share Contact
                    </button>
                    <button
                      onClick={() =>
                        respondMutation.mutate({ requestId: item.request.id, status: 'DECLINED' })
                      }
                      disabled={respondMutation.isPending}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
