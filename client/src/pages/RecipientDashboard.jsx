import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  createRequest,
  fetchRequests,
  updateRequestStatus,
} from '../api/requestApi';
import { BLOOD_GROUPS, URGENCY_LEVELS, formatDateTime } from '../utils/constants';
import LocationPicker from '../components/map/LocationPicker';
import { StatusBadge, UrgencyBadge } from '../components/request/StatusBadge';
import DonorCard from '../components/donor/DonorCard';
import Loader from '../components/common/Loader';
import ContactVerification from '../components/common/ContactVerification';

const RecipientDashboard = () => {
  const { user } = useAuth();
  const { lastRequestEvent } = useSocket();

  const [requests, setRequests] = useState([]);
  const [matchedDonors, setMatchedDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    bloodGroup: 'B+',
    units: 1,
    hospitalName: '',
    city: '',
    area: '',
    lat: '',
    lng: '',
    urgency: 'urgent',
    notes: '',
  });

  const loadRequests = useCallback(async () => {
    try {
      const data = await fetchRequests();
      setRequests(data.requests || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load blood requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests, lastRequestEvent]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const data = await createRequest(form);
      setMessage(data.message);
      setMatchedDonors(data.matchedDonors || []);
      setForm({
        bloodGroup: 'B+',
        units: 1,
        hospitalName: '',
        city: '',
        area: '',
        lat: '',
        lng: '',
        urgency: 'urgent',
        notes: '',
      });
      await loadRequests();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create blood request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    setError('');
    setMessage('');
    try {
      const data = await updateRequestStatus(id, nextStatus);
      setMessage(data.message);
      await loadRequests();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        r.hospitalName?.toLowerCase().includes(q) ||
        r.location?.city?.toLowerCase().includes(q) ||
        r.bloodGroup?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (loading) return <Loader label="Loading recipient dashboard..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recipient Dashboard</h1>
          <p className="text-sm text-slate-600">
            Welcome, <strong>{user.name}</strong>. Submit blood requests and track donor responses.
          </p>
        </div>

        <Link
          to="/donors"
          className="px-4 py-2.5 rounded-xl bg-white border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 inline-flex items-center gap-2 self-start"
        >
          <Search className="w-4 h-4" />
          Search Potential Donors
        </Link>
      </div>

      <ContactVerification />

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

      {matchedDonors.length > 0 && (
        <section className="bg-white rounded-2xl border border-red-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Nearest Matching Donors Found ({matchedDonors.length})
              </h2>
              <p className="text-xs text-slate-600">
                You can view their details and contact them directly by phone or email.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMatchedDonors([])}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700"
            >
              Dismiss
            </button>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matchedDonors.map((donor) => (
              <DonorCard key={donor._id} donor={donor} />
            ))}
          </div>
        </section>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Create Blood Request Form */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-red-600" />
            <h2 className="text-lg font-bold text-slate-900">Create Blood Request</h2>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="req-bloodGroup"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Blood Group *
                </label>
                <select
                  id="req-bloodGroup"
                  value={form.bloodGroup}
                  onChange={(e) => setForm((f) => ({ ...f, bloodGroup: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 outline-none"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="req-units"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Units *
                </label>
                <input
                  id="req-units"
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={form.units}
                  onChange={(e) => setForm((f) => ({ ...f, units: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="req-urgency"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Urgency
                </label>
                <select
                  id="req-urgency"
                  value={form.urgency}
                  onChange={(e) => setForm((f) => ({ ...f, urgency: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 outline-none"
                >
                  {URGENCY_LEVELS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="req-hospital"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Hospital / Blood Bank Name *
              </label>
              <input
                id="req-hospital"
                type="text"
                required
                value={form.hospitalName}
                onChange={(e) => setForm((f) => ({ ...f, hospitalName: e.target.value }))}
                placeholder="e.g., Manipal Hospital, Old Airport Road"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="req-city"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  City *
                </label>
                <input
                  id="req-city"
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  placeholder="e.g., Bengaluru"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="req-area"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Area / Locality
                </label>
                <input
                  id="req-area"
                  type="text"
                  value={form.area}
                  onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                  placeholder="e.g., HAL Airport Rd"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
                />
              </div>
            </div>

            <LocationPicker
              lat={form.lat}
              lng={form.lng}
              city={form.city}
              area={form.area}
              label="Hospital Location on Map (Optional)"
              onChange={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))}
            />

            <div>
              <label
                htmlFor="req-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Coordination Notes
              </label>
              <textarea
                id="req-notes"
                rows={2}
                maxLength={500}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Blood bank desk hours or ward reference (no sensitive medical records)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
            >
              {submitting ? 'Submitting Request...' : 'Submit Blood Request'}
            </button>
          </form>
        </section>

        {/* My Requests List & Filter Table */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Your Blood Requests</h2>

            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                aria-label="Filter requests"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search hospital or city..."
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-red-500 outline-none"
              />
              <select
                aria-label="Filter by request status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white focus:border-red-500 outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="open">Open</option>
                <option value="accepted">Accepted</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No blood requests match your filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Group</th>
                    <th className="py-2.5 pr-3">Hospital &amp; City</th>
                    <th className="py-2.5 pr-3">Urgency</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3">Responses</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((req) => (
                    <tr key={req._id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-extrabold text-red-700">{req.bloodGroup}</td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 text-xs">{req.hospitalName}</p>
                        <p className="text-[11px] text-slate-500">
                          {req.location?.city} · {req.units} unit{req.units > 1 ? 's' : ''} ·{' '}
                          {formatDateTime(req.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <UrgencyBadge urgency={req.urgency} />
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-700">
                        {req.acceptedCount || 0} accepted / {req.responsesCount || 0} total
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/requests/${req._id}`}
                          className="inline-block px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                        >
                          View
                        </Link>
                        {['open', 'accepted'].includes(req.status) && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(req._id, 'completed')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(req._id, 'cancelled')}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default RecipientDashboard;
