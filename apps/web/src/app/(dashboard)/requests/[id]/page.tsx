'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BloodRequestSummary, RequestDonorMatch } from '@blood-donor/shared';
import { Mail, MessageSquare, PhoneCall, Send } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const DonorMap = dynamic(() => import('@/components/map/DonorMap'), { ssr: false });

interface RequestDetail extends BloodRequestSummary {
  responses: RequestDonorMatch[];
}

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['request-detail', params.id],
    queryFn: () => apiFetch<RequestDetail>(`/requests/${params.id}`),
    enabled: Boolean(user && params.id),
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'FULFILLED' | 'CANCELLED') =>
      apiFetch(`/requests/${params.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request-detail', params.id] });
    },
  });

  const respondMutation = useMutation({
    mutationFn: (status: 'ACCEPTED' | 'DECLINED') =>
      apiFetch(`/requests/${params.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request-detail', params.id] });
    },
  });

  const expandMutation = useMutation({
    mutationFn: (radiusKm: number) =>
      apiFetch<{ newlyNotified: number; radiusKm: number }>(`/requests/${params.id}/expand`, {
        method: 'POST',
        body: JSON.stringify({ radiusKm }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request-detail', params.id] });
    },
  });

  const [smsStatusBanner, setSmsStatusBanner] = useState<string | null>(null);

  const notifySmsMutation = useMutation({
    mutationFn: (radiusKm: number) =>
      apiFetch<{
        recipientCount: number;
        provider: string;
        sentCount: number;
        failedCount: number;
      }>(`/requests/${params.id}/notify-sms`, {
        method: 'POST',
        body: JSON.stringify({ radiusKm }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['request-detail', params.id] });
      if (res.recipientCount === 0) {
        setSmsStatusBanner('No eligible donors found in 30 km right now. Try expanding or waiting.');
      } else if (res.provider === 'SIMULATED') {
        setSmsStatusBanner(
          `Phone SMS alert prepared for ${res.sentCount} donor(s) (Dev/Log mode — add Fast2SMS / MSG91 / Twilio key on Render for live carrier SMS).`,
        );
      } else {
        setSmsStatusBanner(
          `Live Phone SMS sent to ${res.sentCount} donor(s) via ${res.provider}!`,
        );
      }
    },
  });

  const notifyEmailMutation = useMutation({
    mutationFn: (radiusKm: number) =>
      apiFetch<{
        recipientCount: number;
        provider: string;
        sentCount: number;
        failedCount: number;
      }>(`/requests/${params.id}/notify-email`, {
        method: 'POST',
        body: JSON.stringify({ radiusKm }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['request-detail', params.id] });
      if (res.sentCount === 0) {
        setSmsStatusBanner(
          'No matched donors in 30 km have an email address saved yet (donors can add email in Donor Dashboard).',
        );
      } else if (res.provider === 'SIMULATED') {
        setSmsStatusBanner(
          `Free Email alert prepared for ${res.sentCount} donor(s) (Dev/Log mode — add RESEND_API_KEY, BREVO_API_KEY, or Gmail SMTP_USER/SMTP_PASS on Render for live delivery).`,
        );
      } else {
        setSmsStatusBanner(`Email alerts sent to ${res.sentCount} donor(s) via ${res.provider}!`);
      }
    },
  });

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in to view full request details</h1>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  if (detailQuery.isLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading...</div>;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-sm text-red-600">
        {detailQuery.error instanceof ApiError
          ? detailQuery.error.message
          : 'Failed to load blood request'}
      </div>
    );
  }

  const req = detailQuery.data;
  const isOwner = user.id === req.requesterId || user.role === 'ADMIN';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-red-100 px-2.5 py-1 text-sm font-extrabold text-red-700">
              {req.bloodGroup}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {req.status}
            </span>
            <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-800">
              {req.urgency}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{req.hospitalName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {req.address}, {req.city} &middot; {req.units} unit(s) needed by{' '}
            {new Date(req.neededBy).toLocaleString()}
          </p>
          {req.notes && <p className="mt-2 text-xs text-slate-500">Note: {req.notes}</p>}
          {req.requesterPhone && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <a
                href={`tel:${req.requesterPhone}`}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 hover:bg-emerald-100"
              >
                <PhoneCall className="h-3.5 w-3.5" /> Call {req.requesterPhone}
              </a>
              <a
                href={`sms:${req.requesterPhone}?body=${encodeURIComponent(`Hi ${req.requesterName}, I can donate ${req.bloodGroup} blood for ${req.hospitalName}.`)}`}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-sky-700 hover:bg-sky-100"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Phone SMS
              </a>
              <a
                href={`https://wa.me/${req.requesterPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${req.requesterName}, I can donate ${req.bloodGroup} blood at ${req.hospitalName}.`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1 text-green-700 hover:bg-green-100"
              >
                WhatsApp
              </a>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {isOwner && req.status === 'OPEN' && (
            <>
              <button
                onClick={() => notifySmsMutation.mutate(30)}
                disabled={notifySmsMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {notifySmsMutation.isPending ? 'Sending SMS...' : 'Send Phone SMS Alert'}
              </button>
              <button
                onClick={() => notifyEmailMutation.mutate(30)}
                disabled={notifyEmailMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                <Mail className="h-3.5 w-3.5" />
                {notifyEmailMutation.isPending ? 'Sending Email...' : 'Send Email Alert'}
              </button>
              <button
                onClick={() => expandMutation.mutate(30)}
                disabled={expandMutation.isPending}
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                {expandMutation.isPending ? 'Notifying...' : 'Notify 30 km Area'}
              </button>
              <button
                onClick={() => statusMutation.mutate('FULFILLED')}
                disabled={statusMutation.isPending}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Mark Fulfilled
              </button>
              <button
                onClick={() => statusMutation.mutate('CANCELLED')}
                disabled={statusMutation.isPending}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel Request
              </button>
            </>
          )}
          {!isOwner && req.status === 'OPEN' && (
            <>
              <button
                onClick={() => respondMutation.mutate('ACCEPTED')}
                disabled={respondMutation.isPending}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Accept & Donate
              </button>
              <button
                onClick={() => respondMutation.mutate('DECLINED')}
                disabled={respondMutation.isPending}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Decline
              </button>
            </>
          )}
        </div>
      </div>

      {smsStatusBanner && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {smsStatusBanner}
        </div>
      )}

      {notifySmsMutation.error instanceof ApiError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {notifySmsMutation.error.message}
        </div>
      )}

      {respondMutation.error instanceof ApiError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {respondMutation.error.message}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DonorMap
            centerLat={req.latitude}
            centerLng={req.longitude}
            radiusKm={30}
            centerLabel={req.hospitalName}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Matched Donors ({req.responses.length})</h2>
          <p className="mt-1 text-xs text-slate-500">
            Phone numbers are revealed only after a donor accepts.
          </p>

          <div className="mt-4 space-y-3">
            {req.responses.length === 0 && (
              <p className="text-sm text-slate-500">No donors notified yet.</p>
            )}
            {req.responses.map((res) => (
              <div
                key={res.id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {res.donorName} ({res.donorBloodGroup})
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
                    {res.status}
                  </span>
                </div>
                {res.distanceKm !== null && (
                  <p className="mt-1 text-xs text-slate-500">~{res.distanceKm} km away</p>
                )}
                {res.donorPhone && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    <a
                      href={`tel:${res.donorPhone}`}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-1 text-emerald-800 hover:bg-emerald-200"
                    >
                      <PhoneCall className="h-3 w-3" /> {res.donorPhone}
                    </a>
                    <a
                      href={`sms:${res.donorPhone}?body=${encodeURIComponent(`Urgent: Need ${req.bloodGroup} blood at ${req.hospitalName}, ${req.city}. Thank you for accepting!`)}`}
                      className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-2 py-1 text-sky-800 hover:bg-sky-200"
                    >
                      <MessageSquare className="h-3 w-3" /> SMS
                    </a>
                    <a
                      href={`https://wa.me/${res.donorPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Urgent: Need ${req.bloodGroup} blood at ${req.hospitalName}, ${req.city}. Thank you for accepting!`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md bg-green-100 px-2 py-1 text-green-800 hover:bg-green-200"
                    >
                      WhatsApp
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
