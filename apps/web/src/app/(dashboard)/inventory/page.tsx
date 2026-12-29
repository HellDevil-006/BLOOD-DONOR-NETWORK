'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BLOOD_GROUPS,
  BloodGroup,
  HospitalSummary,
  InventoryItemSummary,
} from '@blood-donor/shared';
import { BadgeCheck, Building2, PhoneCall, Plus } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function InventoryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [bloodGroup, setBloodGroup] = useState<string>('');
  const [city, setCity] = useState<string>('');

  // Hospital registration state
  const [showRegister, setShowRegister] = useState(false);
  const [hospName, setHospName] = useState('');
  const [hospAddress, setHospAddress] = useState('');
  const [hospCity, setHospCity] = useState('New Delhi');
  const [hospPhone, setHospPhone] = useState('');
  const [hospLat, setHospLat] = useState('28.6139');
  const [hospLng, setHospLng] = useState('77.2090');

  // Stock update state
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [editGroup, setEditGroup] = useState<BloodGroup>('O+');
  const [editUnits, setEditUnits] = useState<number>(5);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const inventoryQuery = useQuery({
    queryKey: ['inventory', bloodGroup, city],
    queryFn: () => {
      const params = new URLSearchParams();
      if (bloodGroup) params.set('bloodGroup', bloodGroup);
      if (city.trim()) params.set('city', city.trim());
      return apiFetch<InventoryItemSummary[]>(`/inventory?${params.toString()}`);
    },
  });

  const canManageStock = user?.role === 'HOSPITAL' || user?.role === 'ADMIN';

  const myHospitalsQuery = useQuery({
    queryKey: ['my-hospitals'],
    queryFn: () => apiFetch<HospitalSummary[]>('/hospitals/mine'),
    enabled: Boolean(canManageStock),
  });

  const registerHospitalMutation = useMutation({
    mutationFn: () =>
      apiFetch<HospitalSummary>('/hospitals', {
        method: 'POST',
        body: JSON.stringify({
          name: hospName,
          address: hospAddress,
          city: hospCity,
          latitude: Number(hospLat),
          longitude: Number(hospLng),
          contactPhone: hospPhone,
        }),
      }),
    onSuccess: (created) => {
      setActionError(null);
      setActionSuccess(`Registered ${created.name}.`);
      setSelectedHospitalId(created.id);
      setShowRegister(false);
      setHospName('');
      setHospAddress('');
      setHospPhone('');
      queryClient.invalidateQueries({ queryKey: ['my-hospitals'] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(err instanceof ApiError ? err.message : 'Failed to register hospital');
    },
  });

  const updateStockMutation = useMutation({
    mutationFn: () =>
      apiFetch<InventoryItemSummary>('/inventory', {
        method: 'PUT',
        body: JSON.stringify({
          hospitalId: selectedHospitalId || myHospitalsQuery.data?.[0]?.id,
          bloodGroup: editGroup,
          unitsAvailable: Number(editUnits),
        }),
      }),
    onSuccess: (updated) => {
      setActionError(null);
      setActionSuccess(
        `Updated ${updated.hospitalName}: ${updated.bloodGroup} = ${updated.unitsAvailable} unit(s).`,
      );
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['my-hospitals'] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(err instanceof ApiError ? err.message : 'Failed to update blood stock');
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Blood Bank Inventory</h1>
          <p className="text-sm text-slate-600">
            Live blood unit availability across verified hospitals and blood banks.
          </p>
        </div>

        {canManageStock && (
          <button
            type="button"
            onClick={() => setShowRegister((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
          >
            <Plus className="h-4 w-4" /> Register Blood Bank
          </button>
        )}
      </div>

      {/* Hospital / Blood Bank Management Panel */}
      {canManageStock && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Manage Your Blood Bank Stock</h2>

          {actionError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {actionError}
            </div>
          )}
          {actionSuccess && (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {actionSuccess}
            </div>
          )}

          {showRegister && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                registerHospitalMutation.mutate();
              }}
              className="mt-4 grid gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-3"
            >
              <input
                type="text"
                required
                placeholder="Blood Bank / Hospital Name"
                value={hospName}
                onChange={(e) => setHospName(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Address"
                value={hospAddress}
                onChange={(e) => setHospAddress(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="City"
                value={hospCity}
                onChange={(e) => setHospCity(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="tel"
                required
                placeholder="Contact Phone (+91...)"
                value={hospPhone}
                onChange={(e) => setHospPhone(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="any"
                required
                placeholder="Latitude"
                value={hospLat}
                onChange={(e) => setHospLat(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="any"
                required
                placeholder="Longitude"
                value={hospLng}
                onChange={(e) => setHospLng(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={registerHospitalMutation.isPending}
                className="sm:col-span-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {registerHospitalMutation.isPending ? 'Saving...' : 'Save Blood Bank'}
              </button>
            </form>
          )}

          {(myHospitalsQuery.data?.length ?? 0) > 0 ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateStockMutation.mutate();
              }}
              className="mt-4 grid gap-3 sm:grid-cols-4"
            >
              <select
                value={selectedHospitalId || myHospitalsQuery.data?.[0]?.id || ''}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {myHospitalsQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.city})
                  </option>
                ))}
              </select>

              <select
                value={editGroup}
                onChange={(e) => setEditGroup(e.target.value as BloodGroup)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={0}
                max={500}
                value={editUnits}
                onChange={(e) => setEditUnits(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />

              <button
                type="submit"
                disabled={updateStockMutation.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                {updateStockMutation.isPending ? 'Updating...' : 'Update Units'}
              </button>
            </form>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              Click &ldquo;Register Blood Bank&rdquo; above to add your hospital and manage stock.
            </p>
          )}
        </div>
      )}

      {/* Search Filters */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-600">Blood Group</label>
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">City</label>
          <input
            type="text"
            placeholder="Search by city (e.g. New Delhi)..."
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Inventory Cards */}
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {inventoryQuery.isLoading && <p className="text-sm text-slate-500">Loading stock...</p>}
        {!inventoryQuery.isLoading && (inventoryQuery.data?.length ?? 0) === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No matching blood units found.
          </div>
        )}

        {inventoryQuery.data?.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-base font-extrabold text-red-700">
                  {item.bloodGroup}
                </span>
                <div>
                  <h3 className="flex items-center gap-1 font-semibold text-slate-900">
                    <Building2 className="h-4 w-4 text-slate-400" />
                    {item.hospitalName}
                    {item.isHospitalVerified && (
                      <span title="Verified Blood Bank">
                        <BadgeCheck className="h-4 w-4 text-sky-600" />
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {item.address}, {item.city}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  item.unitsAvailable > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.unitsAvailable} units
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <a
                href={`tel:${item.contactPhone}`}
                className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
              >
                <PhoneCall className="h-3.5 w-3.5" /> {item.contactPhone}
              </a>
              <span>Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
