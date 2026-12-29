'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AREA_RADIUS_OPTIONS_KM,
  BLOOD_GROUPS,
  CreateBloodRequestInput,
  createBloodRequestSchema,
  DEFAULT_SEARCH_RADIUS_KM,
  URGENCY_LEVELS,
} from '@blood-donor/shared';
import { LocateFixed } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function NewRequestPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultNeededBy = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 16);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateBloodRequestInput>({
    resolver: zodResolver(createBloodRequestSchema),
    defaultValues: {
      bloodGroup: 'O+',
      units: 1,
      urgency: 'HIGH',
      neededBy: defaultNeededBy,
      latitude: 28.6139,
      longitude: 77.209,
      city: 'New Delhi',
      radiusKm: DEFAULT_SEARCH_RADIUS_KM,
      sendSms: true,
      sendEmail: true,
    },
  });

  function detectGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setValue('latitude', Number(pos.coords.latitude.toFixed(4)));
      setValue('longitude', Number(pos.coords.longitude.toFixed(4)));
    });
  }

  async function onSubmit(values: CreateBloodRequestInput) {
    setServerError(null);
    try {
      const payload = {
        ...values,
        neededBy: new Date(values.neededBy).toISOString(),
      };
      const res = await apiFetch<{ request: { id: string } }>('/requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      router.push(`/requests/${res.request.id}`);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Failed to create blood request');
    }
  }

  if (isLoading) {
    return <div className="mx-auto max-w-2xl px-4 py-12 text-sm text-slate-500">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to post a blood request</h1>
        <p className="mt-2 text-sm text-slate-600">
          Verified phone login with CAPTCHA helps prevent fake emergency requests.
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

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Create Blood Request</h1>
        <p className="mt-1 text-sm text-slate-600">
          We will immediately match and alert eligible compatible donors nearby.
        </p>

        {serverError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Blood Group</label>
              <select
                {...register('bloodGroup')}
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
              <label className="block text-sm font-medium text-slate-700">Units</label>
              <input
                type="number"
                min={1}
                max={20}
                {...register('units')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.units && (
                <p className="mt-1 text-xs text-red-600">{errors.units.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Urgency</label>
              <select
                {...register('urgency')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {URGENCY_LEVELS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Hospital Name</label>
            <input
              type="text"
              placeholder="AIIMS Trauma Centre"
              {...register('hospitalName')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.hospitalName && (
              <p className="mt-1 text-xs text-red-600">{errors.hospitalName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">City</label>
              <input
                type="text"
                {...register('city')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Needed By</label>
              <input
                type="datetime-local"
                {...register('neededBy')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Hospital Address</label>
            <input
              type="text"
              placeholder="Ward / Gate / Street Address"
              {...register('address')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.address && (
              <p className="mt-1 text-xs text-red-600">{errors.address.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Latitude</label>
              <input
                type="number"
                step="any"
                {...register('latitude')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Longitude</label>
              <input
                type="number"
                step="any"
                {...register('longitude')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={detectGps}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline"
          >
            <LocateFixed className="h-3.5 w-3.5" /> Use current hospital GPS coordinates
          </button>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Notification Area Range (15 km – 30+ km)
            </label>
            <select
              {...register('radiusKm')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {AREA_RADIUS_OPTIONS_KM.map((km) => (
                <option key={km} value={km}>
                  Notify compatible donors within {km} km
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50/70 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              {...register('sendSms')}
              className="mt-0.5 h-4 w-4 accent-red-600"
            />
            <span>
              <strong className="text-red-700">Send SMS to Donors&apos; Phones Immediately:</strong>{' '}
              Dispatches an emergency phone SMS alert to matched donors within your selected area
              range.
            </span>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              {...register('sendEmail')}
              className="mt-0.5 h-4 w-4 accent-sky-600"
            />
            <span>
              <strong className="text-sky-800">Send Free Email Alert to Nearby Donors:</strong>{' '}
              Emails compatible donors within your selected range who added an email address.
            </span>
          </label>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Notes <span className="text-xs text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={2}
              placeholder="Patient ward number, blood bank counter details..."
              {...register('notes')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Creating & Matching Donors...' : 'Broadcast Blood Request'}
          </button>
        </form>
      </div>
    </div>
  );
}
