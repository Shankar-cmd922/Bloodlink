import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, History } from 'lucide-react';
import { confirmDonation, fetchDonationHistory } from '../api/donationApi';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/constants';
import Loader from '../components/common/Loader';

const DonationHistoryPage = () => {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmingId, setConfirmingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const data = await fetchDonationHistory();
      setDonations(data.donations || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load donation history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleConfirm = async (id) => {
    setConfirmingId(id);
    setError('');
    setMessage('');
    try {
      const data = await confirmDonation(id, { outcome: 'completed' });
      setMessage(data.message);
      await loadHistory();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm donation.');
    } finally {
      setConfirmingId(null);
    }
  };

  if (loading) return <Loader label="Loading donation history..." />;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <span className="p-2.5 rounded-2xl bg-red-50 text-red-600">
          <History className="w-6 h-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Donation History</h1>
          <p className="text-sm text-slate-600">
            Records of coordinated and completed blood donation events, subject to user confirmation.
          </p>
        </div>
      </div>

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

      {donations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No donation records found yet.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Group</th>
                <th className="py-3 px-4">Hospital</th>
                <th className="py-3 px-4">Donor / Recipient</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4">Confirmations</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {donations.map((item) => {
                const alreadyConfirmedByMe =
                  (user.role === 'donor' && item.confirmedByDonor) ||
                  (user.role === 'recipient' && item.confirmedByRecipient);

                return (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {formatDate(item.eventDate)}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-red-700">{item.bloodGroup}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 text-xs">{item.hospitalName}</p>
                      {item.notes && <p className="text-[11px] text-slate-500">{item.notes}</p>}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      <p>Donor: {item.donorId?.name || '—'}</p>
                      <p className="text-slate-500">Recipient: {item.recipientId?.name || '—'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          item.outcome === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.outcome === 'cancelled'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {item.outcome}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-600">
                      <p>Donor: {item.confirmedByDonor ? 'Confirmed' : 'Pending'}</p>
                      <p>Recipient: {item.confirmedByRecipient ? 'Confirmed' : 'Pending'}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      {item.requestId?._id && (
                        <Link
                          to={`/requests/${item.requestId._id}`}
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Request
                        </Link>
                      )}
                      {user.role !== 'admin' && !alreadyConfirmedByMe && item.outcome !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={confirmingId === item._id}
                          onClick={() => handleConfirm(item._id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Confirm
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DonationHistoryPage;
