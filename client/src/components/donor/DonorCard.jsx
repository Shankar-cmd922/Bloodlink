import { CheckCircle2, Clock, Flag, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { VERIFICATION_STYLES, formatDate } from '../../utils/constants';

const DonorCard = ({ donor, onReport, canReport = false }) => {
  const verifyBadge =
    VERIFICATION_STYLES[donor.verificationStatus] || VERIFICATION_STYLES.pending;
  const phone = donor.contact?.phone;
  const email = donor.contact?.email;

  return (
    <article className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-red-600 text-white font-extrabold text-lg flex items-center justify-center shadow-sm shrink-0">
            {donor.bloodGroup}
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{donor.displayName}</h3>
            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-red-500" />
              {donor.location?.area ? `${donor.location.area}, ` : ''}
              {donor.location?.city}
              {donor.distanceKm !== null && donor.distanceKm !== undefined && (
                <span className="ml-1 font-semibold text-slate-700">
                  · ~{donor.distanceKm} km
                </span>
              )}
            </p>
          </div>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border capitalize ${verifyBadge}`}
        >
          {donor.verificationStatus === 'verified' ? (
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Verified
            </span>
          ) : (
            donor.verificationStatus
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold ${
            donor.availability
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {donor.availability ? 'Available' : 'Currently Unavailable'}
        </span>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 capitalize">
          Prefers: {donor.contactPreference}
        </span>
      </div>

      {(phone || email) && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 space-y-1.5 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Donor Contact Details
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {phone && (
              <a
                href={`tel:${phone}`}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-red-600"
              >
                <Phone className="w-3.5 h-3.5 text-red-600" />
                {phone}
              </a>
            )}
            {email && (
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-red-600"
              >
                <Mail className="w-3.5 h-3.5 text-red-600" />
                {email}
              </a>
            )}
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          Updated {formatDate(donor.lastUpdated)}
        </span>

        <div className="flex items-center gap-2">
          {phone && (
            <a
              href={`tel:${phone}`}
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 inline-flex items-center gap-1"
            >
              <Phone className="w-3 h-3" />
              Call
            </a>
          )}
          {email && (
            <a
              href={`mailto:${email}`}
              className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <Mail className="w-3 h-3" />
              Email
            </a>
          )}
          {canReport && onReport && (
            <button
              type="button"
              onClick={() => onReport(donor)}
              title="Report suspicious profile"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default DonorCard;
