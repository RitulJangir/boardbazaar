import React, { useEffect, useState, useCallback } from 'react';
import {
  Home, Search, CheckCircle2, Clock, ShieldCheck,
  AlertTriangle, Trash2, MapPin
} from 'lucide-react';
import { api, formatINR } from '../api';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad'];
const PROPERTY_TYPES = [
  'Rooftop / Terrace',
  'Commercial Wall / Facade',
  'Highway / Roadside Plot',
  'Housing Society Premise',
  'Open Commercial Land'
];
const OWNER_TYPES = [
  'Individual Property Owner',
  'Commercial Building',
  'Housing Society',
  'Media Agency'
];
const STEPS = ['Submitted', 'Reviewing', 'Verified'];

function StatusStepper({ status }) {
  if (status === 'Rejected') {
    return (
      <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
        Status: Rejected
      </div>
    );
  }
  const activeIdx = Math.max(0, STEPS.indexOf(status));
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <div
            key={step}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold ${
              done
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-slate-50 text-slate-400'
            }`}
          >
            {done ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{step}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function RawPropertyPanel({ user, onRequireAuth, onUserUpdated, onNotify }) {
  const [myProperties, setMyProperties] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingList, setLoadingList] = useState(false);

  // Public Tracking ID lookup
  const [trackCode, setTrackCode] = useState('');
  const [tracked, setTracked] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [trackingBusy, setTrackingBusy] = useState(false);

  // Submission form
  const [form, setForm] = useState({
    property_type: 'Rooftop / Terrace',
    owner_type: 'Individual Property Owner',
    city: 'Bengaluru',
    locality: '',
    landmark: '',
    area_sqft: '800',
    facing_road: '',
    expected_monthly_rent: '45000',
    ownership_proof_ready: true,
    contact_phone: user?.phone || '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (user?.phone && !form.contact_phone) {
      setForm((prev) => ({ ...prev, contact_phone: user.phone }));
    }
  }, [user, form.contact_phone]);

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyProperties([]);
      return;
    }
    setLoadingList(true);
    try {
      const res = await api.getMyProperties();
      setMyProperties(res.properties || []);
      setIsAdmin(Boolean(res.is_admin));
    } catch (err) {
      onNotify?.(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [user, onNotify]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    setTrackError('');
    setTracked(null);
    setTrackingBusy(true);
    try {
      const { property } = await api.trackProperty(trackCode.trim());
      setTracked(property);
    } catch (err) {
      setTrackError(err.message);
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const { property } = await api.createProperty(form);
      if (user && !user.phone && onUserUpdated) {
        onUserUpdated({ ...user, phone: form.contact_phone.trim() });
      }
      onNotify?.(`Property submitted! Tracking ID: ${property.tracking_code}`);
      setForm((prev) => ({
        ...prev,
        locality: '',
        landmark: '',
        facing_road: '',
        notes: ''
      }));
      loadMine();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.updatePropertyStatus(id, status);
      loadMine();
      onNotify?.(`Application updated to ${status}`);
    } catch (err) {
      onNotify?.(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Withdraw and delete this property application?')) return;
    try {
      await api.deleteProperty(id);
      loadMine();
      onNotify?.('Property application withdrawn');
    } catch (err) {
      onNotify?.(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner + Anti-Fraud Reminder */}
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              <Home className="h-3.5 w-3.5" /> Raw Space Supply • Zero Listing Fee
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-brand-900">
              Offer Your Rooftop, Wall, or Highway Plot for Hoarding
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Don&apos;t own a billboard structure yet? Homeowners, commercial complexes, housing societies, and highway landowners can register raw spaces here to earn recurring monthly rent from verified OOH agencies.
            </p>
          </div>

          {/* Already Registered? Quick Status Lookup */}
          <form onSubmit={handleTrack} className="w-full max-w-sm rounded-xl border bg-slate-50 p-3.5">
            <div className="text-xs font-bold text-slate-700">Already registered your property?</div>
            <div className="mt-2 flex gap-2">
              <input
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="Enter ID (e.g., PROP-A1B2C3)"
                className="flex-1 rounded-lg border bg-white px-2.5 py-1.5 text-xs uppercase"
              />
              <button
                type="submit"
                disabled={trackingBusy}
                className="flex items-center gap-1 rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Search className="h-3.5 w-3.5" /> Check
              </button>
            </div>
            {trackError && <p className="mt-2 text-xs text-rose-600">{trackError}</p>}
            {tracked && (
              <div className="mt-3 rounded-lg border bg-white p-2.5 text-xs">
                <div className="flex items-center justify-between font-bold text-brand-900">
                  <span>{tracked.tracking_code}</span>
                  <span>{tracked.city}</span>
                </div>
                <div className="text-slate-600">
                  {tracked.property_type} • {tracked.locality}
                </div>
                <StatusStepper status={tracked.status} />
                <p className="mt-2 text-[11px] text-slate-500">{tracked.status_note}</p>
              </div>
            )}
          </form>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Anti-Fraud Notice:</strong> Registering your rooftop or plot on BoardBazaar is 100% free. Never pay &ldquo;registration fees&rdquo;, &ldquo;NOC deposits&rdquo;, or advance money to anyone claiming to guarantee a hoarding installation.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Submission Form */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm lg:col-span-6">
          <h2 className="text-lg font-bold text-brand-900">List Raw Property for Hoarding</h2>
          <p className="mb-4 text-xs text-slate-500">
            Submit basic location and visibility details. Your phone number stays private and is never published publicly.
          </p>

          {formError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Space Type *</label>
                <select
                  value={form.property_type}
                  onChange={(e) => setForm({ ...form, property_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Owner Type *</label>
                <select
                  value={form.owner_type}
                  onChange={(e) => setForm({ ...form, owner_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {OWNER_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
                <select
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Locality / Area *</label>
                <input
                  required
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  placeholder="e.g., Whitefield Main Road"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Facing Road / Highway</label>
                <input
                  value={form.facing_road}
                  onChange={(e) => setForm({ ...form, facing_road: e.target.value })}
                  placeholder="e.g., NH-48 / Outer Ring Road"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nearby Landmark</label>
                <input
                  value={form.landmark}
                  onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                  placeholder="e.g., Opposite Metro Pillar 42"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Approx Area (sq ft)</label>
                <input
                  type="number"
                  min="50"
                  value={form.area_sqft}
                  onChange={(e) => setForm({ ...form, area_sqft: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Expected Rent (₹/mo)</label>
                <input
                  type="number"
                  min="0"
                  value={form.expected_monthly_rent}
                  onChange={(e) => setForm({ ...form, expected_monthly_rent: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mobile / WhatsApp *</label>
                <input
                  required
                  type="tel"
                  value={form.contact_phone}
                  onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-slate-50 p-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.ownership_proof_ready}
                onChange={(e) => setForm({ ...form, ownership_proof_ready: e.target.checked })}
              />
              Ownership proof / Society NOC / Property tax receipt is available for verification
            </label>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Additional Notes</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Building height, power availability, unobstructed traffic view..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-brand-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting
                ? 'Submitting Application...'
                : user
                ? 'Submit Property for Verification'
                : 'Log in to Submit Property'}
            </button>
          </form>
        </div>

        {/* Right: Application Status Tracker Dashboard */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-brand-900">
                {isAdmin ? 'All Property Applications (Reviewer Mode)' : 'My Application Status Tracker'}
              </h2>
              <p className="text-xs text-slate-500">
                Track progress live: Submitted → Reviewing → Verified
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
          </div>

          {!user ? (
            <div className="rounded-xl border border-dashed bg-slate-50 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">Sign in to view your submitted properties</p>
              <p className="mt-1 text-xs text-slate-500">
                Or use the Tracking ID box at the top right to check any existing application status.
              </p>
              <button
                onClick={onRequireAuth}
                className="mt-4 rounded-lg bg-brand-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Log in / Sign up
              </button>
            </div>
          ) : loadingList ? (
            <div className="space-y-3">
              {[1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-100" />)}
            </div>
          ) : myProperties.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-slate-50 p-8 text-center text-sm text-slate-500">
              No raw properties submitted yet. Fill out the form on the left to register your rooftop, wall, or plot and get an instant Tracking ID.
            </div>
          ) : (
            <div className="space-y-4">
              {myProperties.map((p) => (
                <div key={p.id} className="rounded-xl border bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-brand-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          {p.tracking_code}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border">
                          {p.owner_type}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-bold text-slate-900">{p.property_type}</h3>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5" />
                        {p.locality}, {p.city}
                        {p.facing_road ? ` • ${p.facing_road}` : ''}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-extrabold text-brand-900">
                        {p.expected_monthly_rent > 0 ? `${formatINR(p.expected_monthly_rent)}/mo` : 'Rent Negotiable'}
                      </div>
                      {p.area_sqft > 0 && (
                        <div className="text-[11px] text-slate-500">{p.area_sqft} sq ft</div>
                      )}
                    </div>
                  </div>

                  <StatusStepper status={p.status} />

                  <p className="mt-2.5 text-xs text-slate-600">{p.status_note}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                    {isAdmin ? (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-semibold text-slate-600">Set status:</span>
                        {['Submitted', 'Reviewing', 'Verified', 'Rejected'].map((st) => (
                          <button
                            key={st}
                            onClick={() => handleStatusChange(p.id, st)}
                            className={`rounded px-2 py-1 font-semibold ${
                              p.status === st
                                ? 'bg-brand-900 text-white'
                                : 'border bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Submitted on {new Date(p.created_at).toLocaleDateString('en-IN')}
                      </span>
                    )}

                    <button
                      onClick={() => handleDelete(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" /> Withdraw
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
