'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationItem } from '@blood-donor/shared';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch, getApiBase, getStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export function NotificationBell() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<NotificationItem[]>('/notifications'),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  // Subscribe to real-time Server-Sent Events when logged in
  useEffect(() => {
    if (!user) return;
    const { accessToken } = getStoredTokens();
    if (!accessToken) return;

    const url = `${getApiBase()}/notifications/stream?token=${encodeURIComponent(accessToken)}`;
    const source = new EventSource(url);

    source.onmessage = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['incoming-requests'] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    };

    return () => {
      source.close();
    };
  }, [user, queryClient]);

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (!user) return null;

  const items = notificationsQuery.data || [];
  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-50">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-sm font-semibold text-slate-900">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="mt-2 max-h-80 space-y-2 overflow-y-auto">
            {items.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">No alerts yet.</p>
            )}
            {items.map((item) => {
              const targetHref = item.metadata?.requestId
                ? `/requests/${item.metadata.requestId}`
                : item.metadata?.donationId
                  ? '/donations'
                  : '/donor';
              return (
                <Link
                  key={item.id}
                  href={targetHref}
                  onClick={() => {
                    if (!item.isRead) markReadMutation.mutate(item.id);
                    setOpen(false);
                  }}
                  className={`block rounded-xl border p-2.5 text-xs transition ${
                    item.isRead
                      ? 'border-slate-100 bg-white text-slate-600'
                      : 'border-red-100 bg-red-50/70 text-slate-900'
                  }`}
                >
                  <div className="font-semibold">{item.title}</div>
                  <div className="mt-0.5 text-[11px] opacity-85">{item.message}</div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
