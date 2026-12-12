const AvailabilityToggle = ({ available, loading, onToggle }) => (
  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div>
      <p className="text-sm font-bold text-slate-900">Donor Availability Status</p>
      <p className="text-xs text-slate-500">
        {available
          ? 'You appear in donor searches and receive matching request alerts.'
          : 'You are hidden from active searches and will not receive new match alerts.'}
      </p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(available)}
      disabled={loading}
      onClick={() => onToggle(!available)}
      className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 disabled:opacity-50 ${
        available
          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
      }`}
    >
      {loading ? 'Updating...' : available ? 'Available' : 'Unavailable'}
    </button>
  </div>
);

export default AvailabilityToggle;
