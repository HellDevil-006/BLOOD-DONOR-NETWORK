'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import {
  AREA_RADIUS_OPTIONS_KM,
  BLOOD_GROUPS,
  BloodGroup,
  DEFAULT_SEARCH_RADIUS_KM,
  NearbyDonorSummary,
} from '@blood-donor/shared';
import { LocateFixed, Search } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const DonorMap = dynamic(() => import('@/components/map/DonorMap'), { ssr: false });

export default function FindDonorsPage() {
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [lat, setLat] = useState<number>(28.6139);
  const [lng, setLng] = useState<number>(77.209);
  const [radius, setRadius] = useState<number>(DEFAULT_SEARCH_RADIUS_KM);

  const donorsQuery = useQuery({
    queryKey: ['nearby-donors', bloodGroup, lat, lng, radius],
    queryFn: () =>
      apiFetch<NearbyDonorSummary[]>(
        `/donors/nearby?group=${encodeURIComponent(bloodGroup)}&lat=${lat}&lng=${lng}&radius=${radius}`,
      ),
  });

  function useMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(Number(pos.coords.latitude.toFixed(4)));
      setLng(Number(pos.coords.longitude.toFixed(4)));
    });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Find Nearby Compatible Donors</h1>
      <p className="mt-1 text-sm text-slate-600">
        Shows eligible donors within your radius. Exact location and phone numbers stay protected.
      </p>

      <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-5">
        <div>
          <label className="block text-xs font-medium text-slate-600">Needed Blood Group</label>
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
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
          <label className="block text-xs font-medium text-slate-600">
            Area Range: <span className="font-bold text-red-600">{radius} km</span>
          </label>
          <select
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {AREA_RADIUS_OPTIONS_KM.map((r) => (
              <option key={r} value={r}>
                Within {r} km
              </option>
            ))}
          </select>
          <input
            type="range"
            min={15}
            max={50}
            step={5}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="mt-2 w-full accent-red-600"
            aria-label="Area radius slider"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Latitude</label>
          <input
            type="number"
            step="any"
            value={lat}
            onChange={(e) => setLat(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Longitude</label>
          <input
            type="number"
            step="any"
            value={lng}
            onChange={(e) => setLng(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={useMyLocation}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LocateFixed className="h-4 w-4" /> My GPS
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DonorMap
            centerLat={lat}
            centerLng={lng}
            radiusKm={radius}
            centerLabel={`Need ${bloodGroup}`}
            donors={donorsQuery.data || []}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Compatible Donors</h2>
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
              {donorsQuery.data?.length ?? 0} found
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {donorsQuery.isLoading && (
              <p className="text-sm text-slate-500">Searching compatible donors...</p>
            )}
            {donorsQuery.isError && (
              <p className="text-sm text-red-600">
                Could not connect to API. Start the backend server to query PostGIS donors.
              </p>
            )}
            {!donorsQuery.isLoading &&
              !donorsQuery.isError &&
              (donorsQuery.data?.length ?? 0) === 0 && (
                <div className="py-8 text-center text-sm text-slate-500">
                  <Search className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                  No donors found in {radius} km. Try expanding the radius or posting a request.
                </div>
              )}

            {donorsQuery.data?.map((donor) => (
              <div
                key={donor.donorId}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{donor.displayName}</div>
                  <div className="text-xs text-slate-500">
                    {donor.city} &middot; ~{donor.distanceKm} km away
                  </div>
                </div>
                <span className="rounded-md bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                  {donor.bloodGroup}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
