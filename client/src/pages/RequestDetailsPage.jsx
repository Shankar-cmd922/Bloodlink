import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  fetchRequestById,
  respondToRequest,
  updateRequest,
  updateRequestStatus,
} from '../api/requestApi';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { StatusBadge, UrgencyBadge } from '../components/request/StatusBadge';
import DonorCard from '../components/donor/DonorCard';
import DonorMap from '../components/map/DonorMap';
import ReportModal from '../components/common/ReportModal';
import Loader from '../components/common/Loader';
import { URGENCY_LEVELS, formatDateTime } from '../utils/constants';

const RequestDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { lastRequestEvent } = useSocket();

  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ units: 1, hospitalName: '', urgency: 'urgent', notes: '' });
  const [responseNote, setResponseNote] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  const loadRequest = useCallback(async () => {
    try {
      const data = await fetchRequestById(id);
      setRequest(data.request);
      setEditForm({
        units: data.request.units,
        hospitalName: data.request.hospitalName,
        urgency: data.request.urgency,
        notes: data.request.notes || '',
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load blood request details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest, lastRequestEvent]);

  const handleStatusChange = async (status) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const data = await updateRequestStatus(id, status);
      setMessage(data.message);
      await loadRequest();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const data = await updateRequest(id, editForm);
      setMessage(data.message);
      setEditing(false);
      await loadRequest();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update request.');
    } finally {
      setBusy(false);
    }
  };

  const handleDonorRespond = async (decision) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const data = await respondToRequest(id, decision, responseNote);
      setMessage(data.message);
      setResponseNote('');
      await loadRequest();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record response.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader label="Loading request details..." />;
  if (!request) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-red-700 font-semibold">{error || 'Request not found.'}</p>
        <Link to="/" className="text-sm text-red-600 underline">
          Return Home
        </Link>
      </div>
    );
  }

  const isOwner = request.recipientId?._id === user._id;
  const isAdmin = user.role === 'admin';
  const isDonor = user.role === 'donor';
  const coords = request.location?.geo?.coordinates;
  const hospitalPin =
    Array.isArray(coords) && coords.length === 2
      ? { lat: coords[1], lng: coords[0] }
      : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link
        to={
          user.role === 'admin'
            ? '/admin'
            : user.role === 'donor'
            ? '/donor/dashboard'
            : '/recipient/dashboard'
        }
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-red-600"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </Link>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700" role="status">
          {message}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Request Overview Card */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-red-600 text-white font-extrabold text-xl flex items-center justify-center shrink-0">
                {request.bloodGroup}
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">{request.hospitalName}</h1>
                <p className="text-sm text-slate-600 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-4 h-4 text-red-500" />
                  {request.location?.area ? `${request.location.area}, ` : ''}
                  {request.location?.city}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <UrgencyBadge urgency={request.urgency} />
              <StatusBadge status={request.status} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Units Needed</p>
              <p className="font-bold text-slate-900">{request.units}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Recipient</p>
              <p className="font-bold text-slate-900">{request.recipientId?.name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Created</p>
              <p className="font-semibold text-slate-800 text-xs">
                {formatDateTime(request.createdAt)}
              </p>
            </div>
          </div>

          {request.notes && (
            <div className="text-sm text-slate-700 bg-slate-50 rounded-xl p-4 border border-slate-100">
              <p className="text-xs font-semibold text-slate-500 mb-1">Notes</p>
              <p>{request.notes}</p>
            </div>
          )}

          {/* Consent-based Recipient Contact Box */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Recipient Coordination Contact
              </p>
              {!isOwner && !isAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      userId: request.recipientId?._id,
                      name: request.recipientId?.name,
                    })
                  }
                  className="text-xs text-slate-500 hover:text-red-600 inline-flex items-center gap-1"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report
                </button>
              )}
            </div>

            {request.recipientId?.phone || request.recipientId?.email ? (
              <div className="flex flex-wrap gap-4 text-sm text-slate-800">
                {request.recipientId.phone && (
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Phone className="w-4 h-4 text-red-600" />
                    {request.recipientId.phone}
                  </span>
                )}
                {request.recipientId.email && (
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Mail className="w-4 h-4 text-red-600" />
                    {request.recipientId.email}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                Protected by consent workflow. Contact details unlock automatically once you accept
                this request.
              </p>
            )}
          </div>

          {/* Owner / Admin Edit & Status Actions */}
          {(isOwner || isAdmin) && ['open', 'accepted'].includes(request.status) && (
            <div className="pt-3 border-t border-slate-100 space-y-4">
              {editing ? (
                <form onSubmit={handleEditSave} className="space-y-3 bg-slate-50 p-4 rounded-xl">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="edit-units" className="block text-xs font-semibold mb-1">
                        Units
                      </label>
                      <input
                        id="edit-units"
                        type="number"
                        min={1}
                        max={10}
                        value={editForm.units}
                        onChange={(e) => setEditForm((f) => ({ ...f, units: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-urgency" className="block text-xs font-semibold mb-1">
                        Urgency
                      </label>
                      <select
                        id="edit-urgency"
                        value={editForm.urgency}
                        onChange={(e) => setEditForm((f) => ({ ...f, urgency: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                      >
                        {URGENCY_LEVELS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="edit-hosp" className="block text-xs font-semibold mb-1">
                        Hospital
                      </label>
                      <input
                        id="edit-hosp"
                        type="text"
                        value={editForm.hospitalName}
                        onChange={(e) =>
                          setEditForm((f) => ({ ...f, hospitalName: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                    >
                      Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit Request
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatusChange('completed')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    Mark Completed
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatusChange('cancelled')}
                    className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-300"
                  >
                    Cancel Request
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Donor Accept / Decline Controls */}
          {isDonor && !['completed', 'cancelled'].includes(request.status) && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Your Donor Response
              </p>
              <input
                type="text"
                value={responseNote}
                onChange={(e) => setResponseNote(e.target.value)}
                placeholder="Optional coordination note (e.g., reachable after 2 PM)..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || request.myResponse === 'accepted'}
                  onClick={() => handleDonorRespond('accepted')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {request.myResponse === 'accepted' ? 'Accepted' : 'Accept & Share Contact'}
                </button>
                <button
                  type="button"
                  disabled={busy || request.myResponse === 'declined'}
                  onClick={() => handleDonorRespond('declined')}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  {request.myResponse === 'declined' ? 'Declined' : 'Decline'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Matching Donors, Responses & Hospital Map */}
        <div className="lg:col-span-5 space-y-6">
          {(isOwner || isAdmin) && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Nearest Matching Donors ({request.matchingDonors?.length || 0})
                </h2>
                <p className="text-xs text-slate-500">
                  Available donors matching {request.bloodGroup} near {request.location?.city}. Contact them directly below.
                </p>
              </div>

              {!request.matchingDonors || request.matchingDonors.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  No matching available donors found nearby yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {request.matchingDonors.map((donor) => (
                    <DonorCard
                      key={donor._id}
                      donor={donor}
                      canReport={isOwner}
                      onReport={(d) => setReportTarget({ userId: d.userId, name: d.displayName })}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Donor Responses ({request.responses?.length || 0})
            </h2>

            {(!request.responses || request.responses.length === 0) ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No donor responses recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {request.responses.map((resp) => (
                  <div
                    key={resp.donorId}
                    className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          {resp.donorName}
                          {resp.verificationStatus === 'verified' && (
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {resp.bloodGroup} · {resp.area ? `${resp.area}, ` : ''}
                          {resp.city}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          resp.status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {resp.status}
                      </span>
                    </div>

                    {resp.message && (
                      <p className="text-xs text-slate-600 italic">&ldquo;{resp.message}&rdquo;</p>
                    )}

                    {resp.contact && (
                      <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-3 text-xs font-medium text-slate-800">
                        {resp.contact.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-red-600" />
                            {resp.contact.phone}
                          </span>
                        )}
                        {resp.contact.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-red-600" />
                            {resp.contact.email}
                          </span>
                        )}
                      </div>
                    )}

                    {isOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({ userId: resp.donorId, name: resp.donorName })
                        }
                        className="text-[11px] text-slate-500 hover:text-red-600 inline-flex items-center gap-1"
                      >
                        <Flag className="w-3 h-3" />
                        Report donor
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {hospitalPin && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-slate-800">Hospital &amp; Nearby Donors Map</h2>
              <DonorMap
                donors={isOwner || isAdmin ? request.matchingDonors || [] : []}
                searchCenter={hospitalPin}
                heightClass="h-64"
              />
            </section>
          )}
        </div>
      </div>

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        reportedUserId={reportTarget?.userId}
        reportedUserName={reportTarget?.name}
        requestId={request._id}
      />
    </div>
  );
};

export default RequestDetailsPage;
