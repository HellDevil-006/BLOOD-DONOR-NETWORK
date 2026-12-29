'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AuthTokens,
  CaptchaChallengeResponse,
  REGISTERABLE_ROLES,
} from '@blood-donor/shared';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();

  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof REGISTERABLE_ROLES)[number]>('DONOR');
  const [consentGiven, setConsentGiven] = useState(true);
  const [captcha, setCaptcha] = useState<CaptchaChallengeResponse | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(true);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadCaptcha = useCallback(async (retriesLeft = 3) => {
    setCaptchaLoading(true);
    setCaptchaError(null);
    try {
      const challenge = await apiFetch<CaptchaChallengeResponse>('/auth/captcha');
      setCaptcha(challenge);
      setCaptchaAnswer('');
    } catch (err) {
      const isWarmup = err instanceof ApiError && (err.status === 502 || err.status === 503);
      if (retriesLeft > 0 && (isWarmup || !(err instanceof ApiError))) {
        setCaptchaError('Waking up backend server...');
        await new Promise((r) => setTimeout(r, 4000));
        return loadCaptcha(retriesLeft - 1);
      }
      setCaptcha(null);
      setCaptchaError(err instanceof ApiError ? err.message : 'Could not load CAPTCHA');
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCaptcha(3);
  }, [loadCaptcha]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!captcha) return;
    setError(null);
    setSubmitting(true);

    try {
      const tokens = await apiFetch<AuthTokens>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          captchaId: captcha.captchaId,
          captchaAnswer,
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(email.trim() ? { email: email.trim() } : {}),
          role,
          consentGiven,
        }),
      });
      setSession(tokens);
      const nextRoute =
        tokens.user.role === 'ADMIN'
          ? '/admin'
          : tokens.user.role === 'HOSPITAL'
            ? '/inventory'
            : tokens.user.role === 'DONOR'
              ? '/donor'
              : '/requests';
      router.push(nextRoute);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed');
      await loadCaptcha(0);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-red-600">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            CAPTCHA Protected Login
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Sign In / Register</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your mobile number and complete the CAPTCHA verification to continue.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Mobile Number</label>
            <input
              type="tel"
              required
              placeholder="9876543210 or +919876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Full Name <span className="text-xs text-slate-400">(for new accounts)</span>
            </label>
            <input
              type="text"
              placeholder="Aarav Kumar"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Email <span className="text-xs text-slate-400">(optional, for free emergency alerts)</span>
            </label>
            <input
              type="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Account Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as (typeof REGISTERABLE_ROLES)[number])}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
            >
              <option value="DONOR">Blood Donor</option>
              <option value="REQUESTER">Patient / Family Requester</option>
              <option value="HOSPITAL">Hospital / Blood Bank</option>
            </select>
          </div>

          {/* CAPTCHA Challenge */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Security CAPTCHA</span>
              <button
                type="button"
                onClick={() => loadCaptcha(0)}
                disabled={captchaLoading}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${captchaLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center">
              {captcha?.svgDataUrl ? (
                <img
                  src={captcha.svgDataUrl}
                  alt="CAPTCHA challenge"
                  className="h-14 w-full shrink-0 rounded-lg border border-slate-200 bg-white object-contain sm:w-44"
                />
              ) : captchaLoading ? (
                <div className="flex h-14 w-full shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-center text-xs text-slate-500 sm:w-44">
                  {captchaError || 'Loading...'}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => loadCaptcha(0)}
                  className="flex h-14 w-full shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 px-2 text-center text-xs font-medium text-red-700 hover:bg-red-100 sm:w-44"
                >
                  Tap to Retry
                </button>
              )}

              <input
                type="text"
                required
                maxLength={8}
                placeholder="Type code"
                value={captchaAnswer}
                onChange={(e) => setCaptchaAnswer(e.target.value.toUpperCase())}
                className="h-14 min-w-0 w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 text-center font-mono text-base font-bold uppercase tracking-widest focus:border-red-500 focus:outline-none"
              />
            </div>

            {captchaError && !captchaLoading && (
              <p className="mt-2 text-xs text-red-600">{captchaError}</p>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-red-600"
            />
            <span>
              I consent to store my phone number and approximate location for emergency blood
              matching (DPDP Act compliant; deletable anytime).
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting || !captcha}
            className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? 'Verifying CAPTCHA...' : 'Verify CAPTCHA & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
