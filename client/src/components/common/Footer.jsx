import { Droplet } from 'lucide-react';

const Footer = () => (
  <footer className="bg-white border-t border-slate-200 mt-auto">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <Droplet className="w-4 h-4 text-red-600" />
          <span>BloodLink – Smart Blood Donor &amp; Emergency Finder</span>
        </div>
        <p>Privacy-first, consent-based donor coordination platform.</p>
      </div>
    </div>
  </footer>
);

export default Footer;
