import { Link } from 'react-router-dom';
import { Building2, Clock, MapPin, Users } from 'lucide-react';
import { StatusBadge, UrgencyBadge } from './StatusBadge';
import { formatDateTime } from '../../utils/constants';

const RequestCard = ({ request }) => (
  <article className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4">
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-red-600 text-white font-extrabold text-lg flex items-center justify-center shrink-0">
          {request.bloodGroup}
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">{request.hospitalName}</h3>
          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3.5 h-3.5 text-red-500" />
            {request.location?.area ? `${request.location.area}, ` : ''}
            {request.location?.city}
          </p>
        </div>
      </div>

      <div className="flex flex-col items-end gap-1.5">
        <StatusBadge status={request.status} />
        <UrgencyBadge urgency={request.urgency} />
      </div>
    </div>

    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
      <div className="flex items-center gap-1.5">
        <Building2 className="w-3.5 h-3.5 text-slate-400" />
        <span>
          Units: <strong className="text-slate-900">{request.units}</strong>
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Users className="w-3.5 h-3.5 text-slate-400" />
        <span>
          Responses: <strong className="text-slate-900">{request.responsesCount || 0}</strong>
        </span>
      </div>
    </div>

    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
      <span className="text-[11px] text-slate-500 flex items-center gap-1">
        <Clock className="w-3.5 h-3.5" />
        {formatDateTime(request.createdAt)}
      </span>
      <Link
        to={`/requests/${request._id}`}
        className="px-3.5 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors"
      >
        View Details
      </Link>
    </div>
  </article>
);

export default RequestCard;
