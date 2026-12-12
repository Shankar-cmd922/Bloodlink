import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Ban,
  CheckCircle2,
  ClipboardList,
  Flag,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  fetchAdminDashboard,
  fetchAdminDonors,
  fetchAdminReports,
  fetchAdminRequests,
  fetchAdminUsers,
  reviewAdminReport,
  toggleUserBlock,
  verifyDonorProfile,
} from '../api/adminApi';
import { updateRequestStatus } from '../api/requestApi';
import { VERIFICATION_STYLES, formatDateTime } from '../utils/constants';
import { StatusBadge, UrgencyBadge } from '../components/request/StatusBadge';
import Loader from '../components/common/Loader';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('donors'); // 'donors' | 'users' | 'requests' | 'reports'
  const [summary, setSummary] = useState(null);
  const [donors, setDonors] = useState([]);
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const loadAdminData = useCallback(async () => {
    try {
      const [dashRes, donorRes, userRes, reqRes, repRes] = await Promise.all([
        fetchAdminDashboard(),
        fetchAdminDonors(),
        fetchAdminUsers(),
        fetchAdminRequests(),
        fetchAdminReports(),
      ]);
      setSummary(dashRes.summary);
      setDonors(donorRes.donors || []);
      setUsers(userRes.users || []);
      setRequests(reqRes.requests || []);
      setReports(repRes.reports || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleVerifyDonor = async (donorId, verificationStatus) => {
    setError('');
    setMessage('');
    try {
      const data = await verifyDonorProfile(donorId, { verificationStatus });
      setMessage(data.message);
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update donor verification.');
    }
  };

  const handleBlockUser = async (userId, isBlocked) => {
    setError('');
    setMessage('');
    try {
      const data = await toggleUserBlock(userId, {
        isBlocked,
        blockedReason: isBlocked ? 'Suspended by administrator review' : '',
      });
      setMessage(data.message);
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user status.');
    }
  };

  const handleCloseRequest = async (reqId, status) => {
    setError('');
    setMessage('');
    try {
      const data = await updateRequestStatus(reqId, status);
      setMessage(data.message);
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update request.');
    }
  };

  const handleReportReview = async (reportId, status, blockReportedUser = false) => {
    setError('');
    setMessage('');
    try {
      const data = await reviewAdminReport(reportId, {
        status,
        blockReportedUser,
        adminNotes: `Reviewed by admin (${status})`,
      });
      setMessage(data.message);
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update report.');
    }
  };

  if (loading) return <Loader label="Loading administrator console..." />;

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Administrator Dashboard</h1>
        <p className="text-sm text-slate-600">
          Monitor platform activity, verify donor profiles, manage requests, and review misuse reports.
        </p>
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

      {/* Summary KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Users',
              value: summary.totalUsers,
              sub: `${summary.blockedUsers} blocked`,
              icon: Users,
            },
            {
              label: 'Registered Donors',
              value: summary.totalDonors,
              sub: `${summary.availableDonors} available · ${summary.pendingVerifications} pending`,
              icon: ShieldCheck,
            },
            {
              label: 'Open Requests',
              value: summary.openRequests,
              sub: `${summary.totalRequests} total · ${summary.completedRequests} completed`,
              icon: ClipboardList,
            },
            {
              label: 'Pending Reports',
              value: summary.pendingReports,
              sub: `${summary.completedDonations} confirmed donations`,
              icon: Flag,
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-1.5"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    {kpi.label}
                  </span>
                  <Icon className="w-4 h-4 text-red-600" />
                </div>
                <p className="text-2xl font-extrabold text-slate-900">{kpi.value}</p>
                <p className="text-[11px] text-slate-500">{kpi.sub}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Blood Group Analytics Bar */}
      {summary?.bloodGroupBreakdown?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-red-600" />
            <h2 className="text-sm font-bold text-slate-900">Registered Donors by Blood Group</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {summary.bloodGroupBreakdown.map((item) => (
              <div
                key={item._id}
                className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2"
              >
                <span className="text-sm font-extrabold text-red-700">{item._id}</span>
                <span className="text-xs font-semibold text-slate-700 bg-white px-2 py-0.5 rounded-full">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Management Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 pt-3 flex flex-wrap gap-2 bg-slate-50">
          {[
            { id: 'donors', label: `Donor Verification (${donors.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'requests', label: `Blood Requests (${requests.length})` },
            { id: 'reports', label: `Reports (${reports.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-red-600 text-red-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-x-auto">
          {activeTab === 'donors' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Donor</th>
                  <th className="py-2.5 pr-3">Group</th>
                  <th className="py-2.5 pr-3">Location</th>
                  <th className="py-2.5 pr-3">Availability</th>
                  <th className="py-2.5 pr-3">Verification</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {donors.map((d) => (
                  <tr key={d._id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900 text-xs">{d.userId?.name}</p>
                      <p className="text-[11px] text-slate-500">{d.userId?.email}</p>
                    </td>
                    <td className="py-3 pr-3 font-extrabold text-red-700">{d.bloodGroup}</td>
                    <td className="py-3 pr-3 text-xs text-slate-600">
                      {d.location?.area ? `${d.location.area}, ` : ''}
                      {d.location?.city}
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      {d.availability ? 'Available' : 'Unavailable'}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                          VERIFICATION_STYLES[d.verificationStatus] || VERIFICATION_STYLES.pending
                        }`}
                      >
                        {d.verificationStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleVerifyDonor(d._id, 'verified')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerifyDonor(d._id, 'rejected')}
                        className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'users' && (
            <div className="space-y-4">
              <input
                type="search"
                aria-label="Search users"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full sm:w-72 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-red-500 outline-none"
              />
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Name</th>
                    <th className="py-2.5 pr-3">Email &amp; Phone</th>
                    <th className="py-2.5 pr-3">Role</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u._id}>
                      <td className="py-3 pr-3 font-semibold text-xs text-slate-900">{u.name}</td>
                      <td className="py-3 pr-3 text-xs text-slate-600">
                        <p>{u.email}</p>
                        <p className="text-[11px] text-slate-400">{u.phone}</p>
                      </td>
                      <td className="py-3 pr-3 text-xs font-bold uppercase text-red-700">{u.role}</td>
                      <td className="py-3 pr-3 text-xs">
                        {u.isBlocked ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-semibold">
                            Blocked
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleBlockUser(u._id, !u.isBlocked)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                              u.isBlocked
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-red-50 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            <Ban className="w-3.5 h-3.5" />
                            {u.isBlocked ? 'Unblock' : 'Block'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'requests' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Group</th>
                  <th className="py-2.5 pr-3">Hospital &amp; Recipient</th>
                  <th className="py-2.5 pr-3">Urgency</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td className="py-3 pr-3 font-extrabold text-red-700">{r.bloodGroup}</td>
                    <td className="py-3 pr-3 text-xs">
                      <p className="font-semibold text-slate-900">{r.hospitalName}</p>
                      <p className="text-slate-500">
                        {r.recipientId?.name} · {r.location?.city} · {formatDateTime(r.createdAt)}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <UrgencyBadge urgency={r.urgency} />
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      <Link
                        to={`/requests/${r._id}`}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                      >
                        Details
                      </Link>
                      {['open', 'accepted'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => handleCloseRequest(r._id, 'cancelled')}
                          className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                        >
                          Close
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'reports' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Reported User</th>
                  <th className="py-2.5 pr-3">Reporter</th>
                  <th className="py-2.5 pr-3">Reason</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <tr key={rep._id}>
                    <td className="py-3 pr-3 text-xs">
                      <p className="font-semibold text-slate-900">{rep.reportedUserId?.name}</p>
                      <p className="text-slate-500">{rep.reportedUserId?.email}</p>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600">{rep.reporterId?.name}</td>
                    <td className="py-3 pr-3 text-xs text-slate-700 max-w-xs">
                      <p className="font-semibold">{rep.reason}</p>
                      {rep.details && <p className="text-slate-500">{rep.details}</p>}
                    </td>
                    <td className="py-3 pr-3 text-xs font-semibold capitalize">{rep.status}</td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleReportReview(rep._id, 'resolved', false)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportReview(rep._id, 'resolved', true)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                      >
                        Resolve &amp; Block
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportReview(rep._id, 'dismissed', false)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                      >
                        Dismiss
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
