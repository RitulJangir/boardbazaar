import React, { useState } from 'react';
import { X, Upload, ShieldCheck, MapPin } from 'lucide-react';
import { api } from '../api';
import { BillboardMap } from './BillboardMap';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad'];
const CATEGORIES = ['Hoarding', 'Digital LED', 'Unipole', 'Gantry', 'Bus Shelter', 'Mall Facade'];
const LIGHTING_OPTS = ['Frontlit', 'Backlit', 'Digital LED', 'Non-lit'];
const TRAFFIC_OPTS = ['Premium', 'High', 'Medium'];
const OWNER_TYPES = ['Media Agency', 'Individual Property Owner', 'Commercial Building', 'Housing Society'];
const PERMIT_STATUSES = ['Verified Permit', 'Self-Declared'];

export default function PostBillboardModal({ user, onClose, onCreated, onUserUpdated }) {
  const [form, setForm] = useState({
    title: '',
    category: 'Hoarding',
    city: 'Bengaluru',
    locality: '',
    landmark: '',
    width_ft: '40',
    height_ft: '20',
    monthly_price: '',
    lighting: 'Frontlit',
    traffic: 'High',
    daily_impressions: '80000',
    min_months: '1',
    printing_cost: '15000',
    owner_type: 'Media Agency',
    permit_status: 'Self-Declared',
    seller_phone: user?.phone || '',
    latitude: '',
    longitude: '',
    description: '',
    image_url: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanDigits = String(form.seller_phone || '').replace(/\D/g, '');
    if (cleanDigits.length < 10) {
      setError('Please enter a valid 10-digit WhatsApp / mobile number.');
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (val !== '' && val !== null && val !== undefined) {
          fd.append(key, String(val));
        }
      });
      if (imageFile) {
        fd.append('image', imageFile);
      }

      const { billboard } = await api.createBillboard(fd);

      if (user && !user.phone && onUserUpdated) {
        onUserUpdated({ ...user, phone: form.seller_phone.trim() });
      }

      onCreated(billboard);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="text-xl font-bold text-brand-900">Post a Billboard</h2>
            <p className="text-xs text-slate-500">
              List your erected hoarding, LED screen, or unipole with exact map pin &amp; permit details.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Billboard Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Silk Board Flyover Corner Hoarding"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Format *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">Locality *</label>
              <input
                required
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                placeholder="e.g., Marathahalli"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Interactive Map Pin Drop */}
          <div className="rounded-xl border bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-brand-900">
              <MapPin className="h-4 w-4 text-brand-600" />
              Drop Exact Hoarding Pin on Map (Recommended)
            </div>
            <BillboardMap
              mode="pick"
              city={form.city}
              latitude={form.latitude}
              longitude={form.longitude}
              heightClass="h-52"
              onChange={(lat, lng) => setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))}
            />
          </div>

          {/* Ownership & Municipal Permit Verification */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Ownership &amp; Municipal Permit Declaration
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Municipal Permit Status *
                </label>
                <select
                  value={form.permit_status}
                  onChange={(e) => setForm({ ...form, permit_status: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {PERMIT_STATUSES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nearby Landmark</label>
              <input
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                placeholder="e.g., Near Outer Ring Road Signal"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                WhatsApp / Mobile Number *
              </label>
              <input
                required
                type="tel"
                value={form.seller_phone}
                onChange={(e) => setForm({ ...form, seller_phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-0.5 text-[11px] text-slate-500">
                Hidden from buyers until you unlock WhatsApp inside Chat.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Width (ft) *</label>
              <input
                type="number"
                required
                min="1"
                value={form.width_ft}
                onChange={(e) => setForm({ ...form, width_ft: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Height (ft) *</label>
              <input
                type="number"
                required
                min="1"
                value={form.height_ft}
                onChange={(e) => setForm({ ...form, height_ft: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Monthly Rent (₹) *</label>
              <input
                type="number"
                required
                min="1000"
                value={form.monthly_price}
                onChange={(e) => setForm({ ...form, monthly_price: e.target.value })}
                placeholder="120000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Printing Cost (₹)</label>
              <input
                type="number"
                min="0"
                value={form.printing_cost}
                onChange={(e) => setForm({ ...form, printing_cost: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Lighting</label>
              <select
                value={form.lighting}
                onChange={(e) => setForm({ ...form, lighting: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                {LIGHTING_OPTS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Traffic Tier</label>
              <select
                value={form.traffic}
                onChange={(e) => setForm({ ...form, traffic: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                {TRAFFIC_OPTS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Daily Views</label>
              <input
                type="number"
                min="1000"
                value={form.daily_impressions}
                onChange={(e) => setForm({ ...form, daily_impressions: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Min Months</label>
              <input
                type="number"
                min="1"
                max="12"
                value={form.min_months}
                onChange={(e) => setForm({ ...form, min_months: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Site Photo (JPG / PNG / WEBP, max 5MB)</label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600 hover:border-brand-500">
              <Upload className="h-4 w-4 text-brand-600" />
              <span>{imageFile ? imageFile.name : 'Click to upload billboard photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Facing direction, visibility distance, municipal licence info..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-brand-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? 'Publishing...' : 'Publish Billboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
