import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Pencil, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  confirmVerificationCode,
  sendVerificationCode,
  updateAccountProfile,
} from '../../api/authApi';

const RESEND_SECONDS = 60;

const getRemainingCooldown = (sentAt) => {
  if (!sentAt) return 0;
  const elapsedMs = Date.now() - new Date(sentAt).getTime();
  if (Number.isNaN(elapsedMs) || elapsedMs < 0) return 0;
  return Math.max(0, Math.ceil((RESEND_SECONDS * 1000 - elapsedMs) / 1000));
};

const ChannelRow = ({
  channel,
  label,
  value,
  verified,
  otpStatus,
  initialFeedback,
  icon: Icon,
  onVerified,
  onFeedbackConsumed,
}) => {
  const [codeSent, setCodeSent] = useState(Boolean(otpStatus?.pending));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(() => getRemainingCooldown(otpStatus?.sentAt));
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(value || '');

  useEffect(() => {
    setDraftValue(value || '');
  }, [value]);

  useEffect(() => {
    if (otpStatus?.pending) {
      setCodeSent(true);
      setCooldown(getRemainingCooldown(otpStatus.sentAt));
    }
  }, [otpStatus?.pending, otpStatus?.sentAt]);

  useEffect(() => {
    if (!initialFeedback) return;
    if (initialFeedback.sent) {
      setCodeSent(true);
      setInfo(
        initialFeedback.devCode
          ? `${initialFeedback.message} (Dev code: ${initialFeedback.devCode})`
          : initialFeedback.message
      );
      setError('');
    } else if (initialFeedback.message) {
      setError(initialFeedback.message);
    }
    onFeedbackConsumed?.(channel);
  }, [initialFeedback, channel, onFeedbackConsumed]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSend = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const data = await sendVerificationCode(channel);
      setCodeSent(true);
      setCooldown(RESEND_SECONDS);
      setInfo(
        data.devCode
          ? `${data.message} (Dev code: ${data.devCode})`
          : data.message
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await confirmVerificationCode(channel, code);
      setCode('');
      setCodeSent(false);
      setCooldown(0);
      setInfo(data.message || '');
      await onVerified();
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    const trimmed = draftValue.trim();
    if (!trimmed) {
      setError(`Please enter a valid ${label.toLowerCase()}.`);
      return;
    }

    setBusy(true);
    setError('');
    setInfo('');
    try {
      await updateAccountProfile({ [channel]: trimmed });
      setEditing(false);
      setCode('');
      setCodeSent(false);
      setCooldown(0);
      await onVerified();
      setInfo(`${label} updated. Click Verify to send a code to ${trimmed}.`);
    } catch (err) {
      setError(err.response?.data?.message || `Could not update ${label.toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Icon className="w-5 h-5 text-slate-500 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{value}</p>
              {!editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(true);
                    setDraftValue(value || '');
                    setError('');
                  }}
                  title={`Edit ${label.toLowerCase()}`}
                  aria-label={`Edit ${label.toLowerCase()}`}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {verified ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-green-50 text-green-700 border border-green-200">
            <CheckCircle2 className="w-4 h-4" />
            Verified
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
              <AlertCircle className="w-4 h-4" />
              Not verified
            </span>
            <button
              type="button"
              onClick={handleSend}
              disabled={busy || cooldown > 0 || editing}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : codeSent ? 'Resend code' : 'Verify'}
            </button>
          </div>
        )}
      </div>

      {editing && (
        <form onSubmit={handleSaveContact} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type={channel === 'email' ? 'email' : 'tel'}
            value={draftValue}
            onChange={(e) => setDraftValue(e.target.value)}
            placeholder={channel === 'email' ? 'you@example.com' : '+91 98450 00000'}
            aria-label={`New ${label.toLowerCase()}`}
            required
            className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setDraftValue(value || '');
              setError('');
            }}
            aria-label={`Cancel editing ${label.toLowerCase()}`}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </form>
      )}

      {!verified && !editing && codeSent && (
        <form onSubmit={handleConfirm} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit code"
            aria-label={`${label} verification code`}
            className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
          />
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            Confirm
          </button>
        </form>
      )}

      {info && <p className="mt-2 text-xs text-slate-600">{info}</p>}
      {error && (
        <p className="mt-2 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

const ContactVerification = () => {
  const { user, refreshUser, verificationFeedback, clearVerificationFeedback } = useAuth();
  if (!user) return null;

  const isVerified = Boolean(user.emailVerified);

  return (
    <section
      className={`rounded-2xl border p-5 ${
        isVerified ? 'border-green-200 bg-green-50/40' : 'border-amber-200 bg-amber-50/40'
      }`}
    >
      <h2 className="text-base font-bold text-slate-900">
        {isVerified ? 'Email verified' : 'Verify your email address'}
      </h2>
      <p className="text-sm text-slate-600 mb-3">
        {isVerified
          ? 'Your email is verified. You will receive blood request alerts.'
          : 'Verify your email address to receive blood request alerts.'}
      </p>
      <ChannelRow
        channel="email"
        label="Email"
        value={user.email}
        verified={isVerified}
        otpStatus={user.otpStatus?.email}
        initialFeedback={verificationFeedback?.email}
        icon={Mail}
        onVerified={refreshUser}
        onFeedbackConsumed={clearVerificationFeedback}
      />
    </section>
  );
};

export default ContactVerification;
