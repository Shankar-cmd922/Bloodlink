import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  MapPin,
  Save,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  fetchMyDonorProfile,
  saveDonorProfile,
  updateDonorAvailability,
} from '../api/donorApi';
import { fetchRequests, respondToRequest } from '../api/requestApi';
import {
  BLOOD_GROUPS,
  VERIFICATION_STYLES,
  formatDateTime,
} from '../utils/constants';
import AvailabilityToggle from '../components/donor/AvailabilityToggle';
import LocationPicker from '../components/map/LocationPicker';
import { StatusBadge, UrgencyBadge } from '../components/request/StatusBadge';
import Loader from '../components/common/Loader';
import ContactVerification from '../components/common/ContactVerification';

const DonorDashboard = () => {
  const { user, setDonorProfile } = useAuth();
  const { lastRequestEvent } = useSocket();

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [respondingId, setRespondingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [profile, setProfile] = useState({
    bloodGroup: 'B+',
    contactPreference: 'phone',
    city: '',
    area: '',
    lat: '',
    lng: '',
    availability: true,
    verificationStatus: 'pending',
    verificationNotes: '',
  });
  const [hasProfile, setHasProfile] = useState(false);
  const [requests, setRequests] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const [donorData, reqData] = await Promise.all([
        fetchMyDonorProfile(),
        fetchRequests(),
      ]);

      if (donorData.donor) {
        const d = donorData.donor;
        const coords = d.location?.geo?.coordinates;
        setHasProfile(true);
        setDonorProfile(d);
        setProfile({
          bloodGroup: d.bloodGroup,
          contactPreference: d.contactPreference || 'phone',
          city: d.location?.city || '',
          area: d.location?.area || '',
          lat: Array.isArray(coords) && coords.length === 2 ? coords[1] : '',
          lng: Array.isArray(coords) && coords.length === 2 ? coords[0] : '',
          availability: d.availability,
          verificationStatus: d.verificationStatus,
          verificationNotes: d.verificationNotes || '',
        });
      }
      setRequests(reqData.requests || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load donor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [setDonorProfile]);

  useEffect(() => {
    loadData();
  }, [loadData, lastRequestEvent, user?.emailVerified]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSavingProfile(true);

    try {
      const data = await saveDonorProfile({
        bloodGroup: profile.bloodGroup,
        contactPreference: profile.contactPreference,
        city: profile.city,
        area: profile.area,
        lat: profile.lat,
        lng: profile.lng,
        availability: profile.availability,
      });
      setHasProfile(true);
      setDonorProfile(data.donor);
      setProfile((prev) => ({
        ...prev,
        verificationStatus: data.donor.verificationStatus,
      }));
      setMessage('Donor profile saved successfully.');
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save donor profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleAvailability = async (nextVal) => {
    setError('');
    setMessage('');
    setTogglingAvail(true);
    try {
      const data = await updateDonorAvailability(nextVal);
      setProfile((prev) => ({ ...prev, availability: data.donor.availability }));
      setDonorProfile(data.donor);
      setMessage(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update availability.');
    } finally {
      setTogglingAvail(false);
    }
  };

  const handleRespond = async (requestId, decision) => {
    setRespondingId(requestId);
    setError('');
    setMessage('');
    try {
      const data = await respondToRequest(
        requestId,
        decision,
        decision === 'accepted'
          ? 'Available to coordinate at the hospital blood bank.'
          : 'Unable to donate at this time.'
      );
      setMessage(data.message);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit response.');
    } finally {
      setRespondingId(null);
    }
  };

  if (loading) return <Loader label="Loading donor dashboard..." />;

  const verifyBadge =
    VERIFICATION_STYLES[profile.verificationStatus] || VERIFICATION_STYLES.pending;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Donor Dashboard</h1>
          <p className="text-sm text-slate-600">
            Welcome, <strong>{user.name}</strong>. Manage your availability and respond to blood
            requests.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border capitalize ${verifyBadge}`}
          >
            <ShieldCheck className="w-4 h-4" />
            Verification: {hasProfile ? profile.verificationStatus : 'Not Created'}
          </span>
        </div>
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

      {hasProfile && (
        <AvailabilityToggle
          available={profile.availability}
          loading={togglingAvail}
          onToggle={handleToggleAvailability}
        />
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Donor Profile Form */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your Donor Profile</h2>
            <p className="text-xs text-slate-500">
              Only your city, approximate area, and blood group are visible in public searches.
            </p>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="donor-bloodGroup"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Blood Group *
                </label>
                <select
                  id="donor-bloodGroup"
                  value={profile.bloodGroup}
                  onChange={(e) => setProfile((p) => ({ ...p, bloodGroup: e.target.value }))}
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
                  htmlFor="donor-contactPref"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Contact Preference
                </label>
                <select
                  id="donor-contactPref"
                  value={profile.contactPreference}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, contactPreference: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 outline-none"
                >
                  <option value="phone">Phone</option>
                  <option value="email">Email</option>
                  <option value="both">Both</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="donor-city"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  City *
                </label>
                <input
                  id="donor-city"
                  type="text"
                  required
                  value={profile.city}
                  onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))}
                  placeholder="e.g., Bengaluru"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="donor-area"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Approximate Area
                </label>
                <input
                  id="donor-area"
                  type="text"
                  value={profile.area}
                  onChange={(e) => setProfile((p) => ({ ...p, area: e.target.value }))}
                  placeholder="e.g., Indiranagar"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
                />
              </div>
            </div>

            <LocationPicker
              lat={profile.lat}
              lng={profile.lng}
              city={profile.city}
              area={profile.area}
              onChange={({ lat, lng }) => setProfile((p) => ({ ...p, lat, lng }))}
            />

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Saving Profile...' : 'Save Donor Profile'}
            </button>
          </form>
        </section>

        {/* Incoming & Responded Blood Requests */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Matching &amp; Incoming Requests
              </h2>
              <p className="text-xs text-slate-500">
                Accepting shares your contact details with the recipient for blood-bank coordination.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-50 text-red-700">
              {requests.length} Request{requests.length === 1 ? '' : 's'}
            </span>
          </div>

          {requests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No matching requests right now. Make sure your donor profile blood group and city are
              up to date.
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((req) => (
                <article
                  key={req._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-xl bg-red-600 text-white font-extrabold flex items-center justify-center">
                        {req.bloodGroup}
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{req.hospitalName}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-red-500" />
                          {req.location?.area ? `${req.location.area}, ` : ''}
                          {req.location?.city} · {req.units} unit{req.units > 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <UrgencyBadge urgency={req.urgency} />
                      <StatusBadge status={req.status} />
                    </div>
                  </div>

                  {req.notes && (
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3">{req.notes}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500">
                      Posted {formatDateTime(req.createdAt)}
                      {req.myResponse && (
                        <strong className="ml-2 text-slate-800 capitalize">
                          · Your response: {req.myResponse}
                        </strong>
                      )}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {!['completed', 'cancelled'].includes(req.status) && (
                        <>
                          <button
                            type="button"
                            disabled={respondingId === req._id || req.myResponse === 'accepted'}
                            onClick={() => handleRespond(req._id, 'accepted')}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {req.myResponse === 'accepted' ? 'Accepted' : 'Accept'}
                          </button>

                          <button
                            type="button"
                            disabled={respondingId === req._id || req.myResponse === 'declined'}
                            onClick={() => handleRespond(req._id, 'declined')}
                            className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {req.myResponse === 'declined' ? 'Declined' : 'Decline'}
                          </button>
                        </>
                      )}

                      <Link
                        to={`/requests/${req._id}`}
                        className="px-3.5 py-1.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default DonorDashboard;
