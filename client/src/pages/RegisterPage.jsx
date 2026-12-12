import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../utils/constants';
import LocationPicker from '../components/map/LocationPicker';

const RegisterPage = () => {
  const { register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'recipient',
    bloodGroup: 'B+',
    contactPreference: 'phone',
    city: '',
    area: '',
    lat: '',
    lng: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated && user) {
    const target =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'donor'
        ? '/donor/dashboard'
        : '/recipient/dashboard';
    return <Navigate to={target} replace />;
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.role === 'donor' && (!form.city.trim() || !form.bloodGroup)) {
      setError('Donors must specify their blood group and city.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role,
      };

      if (form.role === 'donor') {
        payload.bloodGroup = form.bloodGroup;
        payload.contactPreference = form.contactPreference;
        payload.city = form.city;
        payload.area = form.area;
        if (form.lat !== '' && form.lng !== '') {
          payload.lat = form.lat;
          payload.lng = form.lng;
        }
      }

      const data = await register(payload);
      navigate(data.user.role === 'donor' ? '/donor/dashboard' : '/recipient/dashboard', {
        replace: true,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl w-full mx-auto px-4 py-10">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Create Your BloodLink Account</h1>
          <p className="text-sm text-slate-500">
            Join as a Blood Donor or Recipient to coordinate emergency needs
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Role selector */}
          <fieldset>
            <legend className="text-sm font-medium text-slate-700 mb-2">
              Register As <span className="text-red-600">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'recipient', title: 'Recipient', desc: 'Create requests & find donors' },
                { value: 'donor', title: 'Blood Donor', desc: 'Share availability & help others' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                    form.role === opt.value
                      ? 'border-red-600 bg-red-50/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={opt.value}
                    checked={form.role === opt.value}
                    onChange={(e) => handleChange('role', e.target.value)}
                    className="sr-only"
                  />
                  <span className="block text-sm font-bold text-slate-900">{opt.title}</span>
                  <span className="block text-xs text-slate-500">{opt.desc}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700 mb-1">
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700 mb-1">
                Phone Number <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                minLength={7}
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+91 98450 00000"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                Include your country code. Blood request alerts are sent to this number by SMS and to your email.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1">
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1">
              Password <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <input
                id="reg-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Donor-specific onboarding fields */}
          {form.role === 'donor' && (
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-red-600">
                Donor Profile Information
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-bloodGroup"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Blood Group <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="reg-bloodGroup"
                    name="bloodGroup"
                    value={form.bloodGroup}
                    onChange={(e) => handleChange('bloodGroup', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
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
                    htmlFor="reg-contactPref"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Contact Preference
                  </label>
                  <select
                    id="reg-contactPref"
                    name="contactPreference"
                    value={form.contactPreference}
                    onChange={(e) => handleChange('contactPreference', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
                  >
                    <option value="phone">Phone</option>
                    <option value="email">Email</option>
                    <option value="both">Phone &amp; Email</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-city" className="block text-sm font-medium text-slate-700 mb-1">
                    City <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-city"
                    name="city"
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    placeholder="e.g., Bengaluru"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-area" className="block text-sm font-medium text-slate-700 mb-1">
                    Approximate Area / Locality
                  </label>
                  <input
                    id="reg-area"
                    name="area"
                    type="text"
                    value={form.area}
                    onChange={(e) => handleChange('area', e.target.value)}
                    placeholder="e.g., Indiranagar"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
                  />
                </div>
              </div>

              <LocationPicker
                lat={form.lat}
                lng={form.lng}
                city={form.city}
                area={form.area}
                onChange={({ lat, lng }) =>
                  setForm((prev) => ({ ...prev, lat, lng }))
                }
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-red-600 hover:text-red-700">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
