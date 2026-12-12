import { useEffect, useRef, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { submitReport } from '../../api/reportApi';

const ReportModal = ({ isOpen, onClose, reportedUserId, reportedUserName, requestId = null }) => {
  const dialogRef = useRef(null);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      setReason('');
      setDetails('');
      setError('');
      setSuccess('');
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim() || reason.trim().length < 3) {
      setError('Please provide a clear reason (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await submitReport({ reportedUserId, requestId, reason, details });
      setSuccess('Report submitted. Our administrators will review this account.');
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="report-dialog-title"
      className="w-full max-w-md rounded-2xl p-0 border border-slate-200 shadow-xl bg-white"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-red-700">
            <Flag className="w-5 h-5" />
            <h1 id="report-dialog-title" className="text-lg font-bold text-slate-900">
              Report User for Misuse
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600 mb-4">
          Reporting <strong className="text-slate-900">{reportedUserName}</strong>. Reports are
          reviewed confidentially by BloodLink administrators.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700" role="status">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="report-reason" className="block text-sm font-medium text-slate-700 mb-1">
              Reason <span className="text-red-600">*</span>
            </label>
            <input
              id="report-reason"
              name="reason"
              type="text"
              autoFocus
              required
              maxLength={150}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Fake request, harassment, or unreachable contact"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
            />
          </div>

          <div>
            <label htmlFor="report-details" className="block text-sm font-medium text-slate-700 mb-1">
              Additional Details
            </label>
            <textarea
              id="report-details"
              name="details"
              rows={3}
              maxLength={600}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide any context helpful for admin review..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};

export default ReportModal;
