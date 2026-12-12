import { REQUEST_STATUS_STYLES, URGENCY_LEVELS } from '../../utils/constants';

export const StatusBadge = ({ status }) => {
  const style = REQUEST_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${style}`}>
      {status}
    </span>
  );
};

export const UrgencyBadge = ({ urgency }) => {
  const match = URGENCY_LEVELS.find((u) => u.value === urgency) || URGENCY_LEVELS[1];
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${match.badge}`}>
      {match.label}
    </span>
  );
};
