export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const URGENCY_LEVELS = [
  { value: 'normal', label: 'Normal', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'urgent', label: 'Urgent', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'critical', label: 'Critical', badge: 'bg-red-100 text-red-800 border-red-300' },
];

export const REQUEST_STATUS_STYLES = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-slate-100 text-slate-700 border-slate-300',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export const VERIFICATION_STYLES = {
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

export const formatDate = (dateValue) => {
  if (!dateValue) return '—';
  return new Date(dateValue).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (dateValue) => {
  if (!dateValue) return '—';
  return new Date(dateValue).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
