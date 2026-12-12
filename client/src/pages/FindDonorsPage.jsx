import { useCallback, useEffect, useState } from 'react';
import { LocateFixed, Map as MapIcon, List, Search } from 'lucide-react';
import { searchDonors } from '../api/donorApi';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../utils/constants';
import DonorCard from '../components/donor/DonorCard';
import DonorMap from '../components/map/DonorMap';
import ReportModal from '../components/common/ReportModal';
import Loader from '../components/common/Loader';

const FindDonorsPage = () => {
  const { user } = useAuth();
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'list' | 'map'
  const [reportTarget, setReportTarget] = useState(null);

  const [filters, setFilters] = useState({
    bloodGroup: 'ALL',
    city: '',
    area: '',
    availability: 'true',
    verifiedOnly: 'false',
    sortBy: 'recent',
    lat: '',
    lng: '',
    radiusKm: '25',
  });

  const runSearch = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = {
        bloodGroup: activeFilters.bloodGroup,
        city: activeFilters.city,
        area: activeFilters.area,
        availability: activeFilters.availability,
        verifiedOnly: activeFilters.verifiedOnly,
        sortBy: activeFilters.sortBy,
      };
      if (activeFilters.lat !== '' && activeFilters.lng !== '') {
        params.lat = activeFilters.lat;
        params.lng = activeFilters.lng;
        params.radiusKm = activeFilters.radiusKm || 25;
      }
      const data = await searchDonors(params);
      setDonors(data.donors || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to search donors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch(filters);
  }, []); // Initial load

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    runSearch(filters);
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextFilters = {
          ...filters,
          lat: Number(pos.coords.latitude.toFixed(3)),
          lng: Number(pos.coords.longitude.toFixed(3)),
          sortBy: 'distance',
        };
        setFilters(nextFilters);
        runSearch(nextFilters);
      },
      () => {
        setError('Unable to access browser location. Filter by city or area instead.');
      }
    );
  };

  const clearGeoFilter = () => {
    const nextFilters = { ...filters, lat: '', lng: '', sortBy: 'recent' };
    setFilters(nextFilters);
    runSearch(nextFilters);
  };

  const searchCenter =
    filters.lat !== '' && filters.lng !== ''
      ? { lat: Number(filters.lat), lng: Number(filters.lng) }
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Find Potential Blood Donors</h1>
          <p className="text-sm text-slate-600">
            Search registered donors by requested blood group, city, approximate area, and radius.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start">
          {[
            { id: 'split', label: 'Split', icon: MapIcon },
            { id: 'list', label: 'List', icon: List },
            { id: 'map', label: 'Map', icon: MapIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                  viewMode === tab.id
                    ? 'bg-red-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <search>
        <form
          onSubmit={handleFilterSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label htmlFor="find-bg" className="block text-xs font-semibold text-slate-700 mb-1">
                Blood Group
              </label>
              <select
                id="find-bg"
                value={filters.bloodGroup}
                onChange={(e) => setFilters((f) => ({ ...f, bloodGroup: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 outline-none"
              >
                <option value="ALL">All Groups</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="find-city" className="block text-xs font-semibold text-slate-700 mb-1">
                City
              </label>
              <input
                id="find-city"
                type="text"
                value={filters.city}
                onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
                placeholder="e.g., Bengaluru"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
              />
            </div>

            <div>
              <label htmlFor="find-area" className="block text-xs font-semibold text-slate-700 mb-1">
                Area / Locality
              </label>
              <input
                id="find-area"
                type="text"
                value={filters.area}
                onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}
                placeholder="e.g., Indiranagar"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 outline-none"
              />
            </div>

            <div>
              <label htmlFor="find-avail" className="block text-xs font-semibold text-slate-700 mb-1">
                Availability
              </label>
              <select
                id="find-avail"
                value={filters.availability}
                onChange={(e) => setFilters((f) => ({ ...f, availability: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 outline-none"
              >
                <option value="true">Available Only</option>
                <option value="">All Registered</option>
              </select>
            </div>

            <div>
              <label htmlFor="find-sort" className="block text-xs font-semibold text-slate-700 mb-1">
                Sort By
              </label>
              <select
                id="find-sort"
                value={filters.sortBy}
                onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 outline-none"
              >
                <option value="recent">Recently Updated</option>
                <option value="verified">Verified First</option>
                <option value="distance" disabled={!searchCenter}>
                  Nearest (Requires GPS)
                </option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 inline-flex items-center justify-center gap-1.5"
              >
                <Search className="w-4 h-4" />
                Search
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={filters.verifiedOnly === 'true'}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, verifiedOnly: e.target.checked ? 'true' : 'false' }))
                  }
                  className="accent-red-600 rounded"
                />
                Verified Donors Only
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseGPS}
                  className="text-red-600 font-semibold hover:text-red-700 inline-flex items-center gap-1"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Filter Near Me
                </button>
                {searchCenter && (
                  <>
                    <select
                      aria-label="Search radius in kilometers"
                      value={filters.radiusKm}
                      onChange={(e) => setFilters((f) => ({ ...f, radiusKm: e.target.value }))}
                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white"
                    >
                      <option value="5">Within 5 km</option>
                      <option value="15">Within 15 km</option>
                      <option value="25">Within 25 km</option>
                      <option value="50">Within 50 km</option>
                    </select>
                    <button
                      type="button"
                      onClick={clearGeoFilter}
                      className="text-slate-500 underline hover:text-slate-700"
                    >
                      Clear GPS
                    </button>
                  </>
                )}
              </div>
            </div>

            <span className="font-semibold text-slate-600">
              Showing {donors.length} matching lead{donors.length === 1 ? '' : 's'}
            </span>
          </div>
        </form>
      </search>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <Loader label="Searching donor directory..." />
      ) : (
        <div
          className={`grid gap-6 ${
            viewMode === 'split' ? 'lg:grid-cols-12 items-start' : 'grid-cols-1'
          }`}
        >
          {viewMode !== 'map' && (
            <div className={viewMode === 'split' ? 'lg:col-span-6 space-y-4' : 'grid md:grid-cols-2 lg:grid-cols-3 gap-4'}>
              {donors.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 col-span-full">
                  No donors match your selected filters. Try broadening the city or blood group.
                </div>
              ) : (
                donors.map((donor) => (
                  <DonorCard
                    key={donor._id}
                    donor={donor}
                    canReport={user.role !== 'admin' && donor.userId !== user._id}
                    onReport={(d) =>
                      setReportTarget({ userId: d.userId, name: d.displayName })
                    }
                  />
                ))
              )}
            </div>
          )}

          {viewMode !== 'list' && (
            <div className={viewMode === 'split' ? 'lg:col-span-6 lg:sticky lg:top-20' : ''}>
              <DonorMap
                donors={donors}
                searchCenter={searchCenter}
                radiusKm={searchCenter ? Number(filters.radiusKm) : 0}
                heightClass={viewMode === 'map' ? 'h-[540px]' : 'h-[480px]'}
              />
              <p className="text-[11px] text-slate-500 mt-2">
                Map pins represent approximate (~1 km) donor neighborhoods to protect user privacy.
              </p>
            </div>
          )}
        </div>
      )}

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        reportedUserId={reportTarget?.userId}
        reportedUserName={reportTarget?.name}
      />
    </div>
  );
};

export default FindDonorsPage;
