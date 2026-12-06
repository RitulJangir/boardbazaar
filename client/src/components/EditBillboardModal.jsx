import React, { useState } from 'react';
import { X, ShieldCheck, MapPin } from 'lucide-react';
import { api } from '../api';
import { BillboardMap } from './BillboardMap';
import PhotoSlotUploader from './PhotoSlotUploader';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad'];
const CATEGORIES = ['Hoarding', 'Digital LED', 'Unipole', 'Gantry', 'Bus Shelter', 'Mall Facade'];
const LIGHTING_OPTS = ['Frontlit', 'Backlit', 'Digital LED', 'Non-lit'];
const TRAFFIC_OPTS = ['Premium', 'High', 'Medium'];
const OWNER_TYPES = ['Media Agency', 'Individual Property Owner', 'Commercial Building', 'Housing Society'];
const PERMIT_STATUSES = ['Verified Permit', 'Self-Declared'];

function extractSlotUrls(board) {
  const map = { day: '', night: '', longshot: '' };
  if (Array.isArray(board.photos) && board.photos.length > 0) {
    for (const p of board.photos) {
      if (p && p.slot && p.url && map[p.slot] !== undefined) {
        map[p.slot] = p.url;
      }
    }
  } else if (board.image_url) {
    map.day = board.image_url;
  }
  return map;
}

export default function EditBillboardModal({ board, onClose, onUpdated }) {
  const [form, setForm] = useState({
    title: board.title || '',
    category: board.category || 'Hoarding',
    city: board.city || 'Bengaluru',
    locality: board.locality || '',
    landmark: board.landmark || '',
    width_ft: String(board.width_ft || 40),
    height_ft: String(board.height_ft || 20),
    monthly_price: String(board.monthly_price || ''),
    printing_cost: String(board.printing_cost || 0),
    lighting: board.lighting || 'Frontlit',
    traffic: board.traffic || 'High',
    daily_impressions: String(board.daily_impressions || 80000),
    min_months: String(board.min_months || 1),
    owner_type: board.owner_type || 'Media Agency',
    permit_status: board.permit_status || 'Self-Declared',
    available: Boolean(board.available),
    latitude: board.latitude ?? '',
    longitude: board.longitude ?? '',
    description: board.description || ''
  });

  const [existingUrls, setExistingUrls] = useState(() => extractSlotUrls(board));
  const [photoFiles, setPhotoFiles] = useState({ day: null, night: null, longshot: null });
  const [removedSlots, setRemovedSlots] = useState({ day: false, night: false, longshot: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (val !== null && val !== undefined) {
          fd.append(key, String(val));
        }
      });

      for (const slot of ['day', 'night', 'longshot']) {
        if (photoFiles[slot]) {
          fd.append(`image_${slot}`, photoFiles[slot]);
        } else if (removedSlots[slot]) {
          fd.append(`remove_${slot}`, 'true');
        } else if (existingUrls[slot]) {
          fd.append(`keep_${slot}`, existingUrls[slot]);
        }
      }

      const { billboard } = await api.updateBillboard(board.id, fd);
      onUpdated?.(billboard);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="text-xl font-bold text-brand-900">Edit Billboard Listing</h2>
            <p className="text-xs text-slate-500">
              Update rent, photos (Day / Night / Long-Shot), permit status, or exact map pin.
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Format</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">City</label>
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* 3-Slot Photo Editor */}
          <PhotoSlotUploader
            files={photoFiles}
            existingUrls={existingUrls}
            onFileSelect={(slot, file) => {
              setPhotoFiles((prev) => ({ ...prev, [slot]: file }));
              setRemovedSlots((prev) => ({ ...prev, [slot]: false }));
            }}
            onClearSlot={(slot) => {
              setPhotoFiles((prev) => ({ ...prev, [slot]: null }));
              setExistingUrls((prev) => ({ ...prev, [slot]: '' }));
              setRemovedSlots((prev) => ({ ...prev, [slot]: true }));
            }}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Landmark</label>
              <input
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.available}
                onChange={(e) => setForm({ ...form, available: e.target.checked })}
              />
              Listing is currently Available for booking
            </label>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Ownership &amp; Permit Status
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={form.owner_type}
                onChange={(e) => setForm({ ...form, owner_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {OWNER_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              <select
                value={form.permit_status}
                onChange={(e) => setForm({ ...form, permit_status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PERMIT_STATUSES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Width (ft)</label>
              <input
                type="number"
                min="1"
                value={form.width_ft}
                onChange={(e) => setForm({ ...form, width_ft: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Height (ft)</label>
              <input
                type="number"
                min="1"
                value={form.height_ft}
                onChange={(e) => setForm({ ...form, height_ft: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Monthly Rent (₹)</label>
              <input
                type="number"
                min="1000"
                value={form.monthly_price}
                onChange={(e) => setForm({ ...form, monthly_price: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Printing (₹)</label>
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
            <select
              value={form.lighting}
              onChange={(e) => setForm({ ...form, lighting: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
            >
              {LIGHTING_OPTS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <select
              value={form.traffic}
              onChange={(e) => setForm({ ...form, traffic: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
            >
              {TRAFFIC_OPTS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input
              type="number"
              min="1000"
              value={form.daily_impressions}
              onChange={(e) => setForm({ ...form, daily_impressions: e.target.value })}
              placeholder="Daily views"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              max="12"
              value={form.min_months}
              onChange={(e) => setForm({ ...form, min_months: e.target.value })}
              placeholder="Min mo"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Interactive Map Pin Editor */}
          <div className="rounded-xl border bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-brand-900">
              <MapPin className="h-4 w-4 text-brand-600" />
              Hoarding Map Pin Location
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
