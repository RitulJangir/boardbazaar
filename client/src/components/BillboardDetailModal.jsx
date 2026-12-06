import React, { useState } from 'react';
import {
  X, MapPin, MessageCircle, Maximize2, Eye, Sun,
  ShieldCheck, Calendar, Building2, AlertTriangle, ExternalLink
} from 'lucide-react';
import BillboardThumb from './BillboardThumb';
import { BillboardMap, getGoogleMapsUrl } from './BillboardMap';
import { api, formatINR, getAssetUrl } from '../api';

export default function BillboardDetailModal({
  board,
  user,
  onClose,
  onRequireAuth,
  onBooked,
  onStartChat,
  onUserUpdated
}) {
  const photos = Array.isArray(board.photos) && board.photos.length > 0
    ? board.photos
    : board.image_url
    ? [{ slot: 'day', label: 'Day View', url: board.image_url }]
    : [];

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [campaignName, setCampaignName] = useState('');
  const [companyName, setCompanyName] = useState(user?.company || '');
  const [buyerPhone, setBuyerPhone] = useState(user?.phone || '');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [months, setMonths] = useState(board.min_months || 1);
  const [includePrinting, setIncludePrinting] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const ownerType = board.owner_type || 'Media Agency';
  const permitStatus = board.permit_status || 'Self-Declared';
  const isVerifiedPermit = permitStatus === 'Verified Permit';

  const rentSubtotal = board.monthly_price * Number(months);
  const printingTotal = includePrinting && board.category !== 'Digital LED' ? (board.printing_cost || 0) : 0;
  const gstAmount = Math.round((rentSubtotal + printingTotal) * 0.18);
  const grandTotal = rentSubtotal + printingTotal + gstAmount;

  const activePhoto = photos[activePhotoIdx] || null;

  const handleBook = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }

    setError('');
    setLoading(true);
    try {
      if (!user.phone) {
        const digits = String(buyerPhone || '').replace(/\D/g, '');
        if (digits.length < 10) {
          setError('Please enter a valid 10-digit mobile number to request booking.');
          setLoading(false);
          return;
        }
        const { user: updatedUser } = await api.updatePhone(buyerPhone.trim());
        onUserUpdated?.(updatedUser);
      }

      const { booking } = await api.createBooking({
        billboard_id: board.id,
        campaign_name: campaignName,
        company_name: companyName,
        start_date: startDate,
        months: Number(months),
        include_printing: includePrinting,
        notes
      });
      onBooked(booking);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b bg-white px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-600">
                {board.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                <Building2 className="h-3 w-3" /> {ownerType}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isVerifiedPermit ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                {permitStatus}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{board.title}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-5">
          {/* Left details */}
          <div className="space-y-4 lg:col-span-3">
            {/* Multi-Angle Photo Gallery */}
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-xl border bg-slate-100">
                {activePhoto ? (
                  <>
                    <img
                      src={getAssetUrl(activePhoto.url)}
                      alt={`${board.title} — ${activePhoto.label}`}
                      className="h-64 w-full object-cover"
                    />
                    <span className="absolute left-3 bottom-3 rounded-md bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-white">
                      {activePhoto.label}
                    </span>
                  </>
                ) : (
                  <BillboardThumb board={board} className="h-64 w-full" />
                )}
              </div>

              {photos.length > 1 && (
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((p, idx) => (
                    <button
                      key={`${p.slot}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`overflow-hidden rounded-lg border-2 text-left transition ${
                        idx === activePhotoIdx
                          ? 'border-brand-900 ring-1 ring-brand-900'
                          : 'border-slate-200 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={getAssetUrl(p.url)}
                        alt={p.label}
                        className="h-14 w-full object-cover"
                      />
                      <div className="bg-white px-2 py-1 text-[10px] font-bold text-slate-700 truncate">
                        {p.label}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-brand-600" />
                <span className="font-medium text-slate-900">{board.locality}, {board.city}</span>
                {board.landmark && <span>• {board.landmark}</span>}
              </div>
              <a
                href={getGoogleMapsUrl(board)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-slate-50"
              >
                Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border bg-slate-50 p-3">
                <div className="flex items-center gap-1 text-xs text-slate-500"><Maximize2 className="h-3.5 w-3.5" /> Size</div>
                <div className="mt-1 text-sm font-bold">{board.width_ft} × {board.height_ft} ft</div>
              </div>
              <div className="rounded-xl border bg-slate-50 p-3">
                <div className="flex items-center gap-1 text-xs text-slate-500"><Sun className="h-3.5 w-3.5" /> Lighting</div>
                <div className="mt-1 text-sm font-bold">{board.lighting}</div>
              </div>
              <div className="rounded-xl border bg-slate-50 p-3">
                <div className="flex items-center gap-1 text-xs text-slate-500"><Eye className="h-3.5 w-3.5" /> Impressions</div>
                <div className="mt-1 text-sm font-bold">{Math.round(board.daily_impressions / 1000)}k / day</div>
              </div>
              <div className="rounded-xl border bg-slate-50 p-3">
                <div className="flex items-center gap-1 text-xs text-slate-500"><ShieldCheck className="h-3.5 w-3.5" /> Traffic</div>
                <div className="mt-1 text-sm font-bold">{board.traffic}</div>
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-sm font-bold text-slate-900">Site Location Map</h3>
              <BillboardMap
                mode="view"
                city={board.city}
                latitude={board.latitude}
                longitude={board.longitude}
                label={`${board.title} (${board.locality})`}
                heightClass="h-52"
              />
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">About this Site</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {board.description || 'Prime outdoor advertising site with unobstructed traffic sightlines. Request municipal permit copy in chat before payment.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-slate-50 p-4">
              <div>
                <div className="text-xs text-slate-500">{ownerType}</div>
                <div className="font-semibold text-slate-900">{board.seller_name}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Permit status: <strong className={isVerifiedPermit ? 'text-emerald-700' : 'text-amber-700'}>{permitStatus}</strong>
                </div>
              </div>
              {user && user.id === board.seller_id ? (
                <span className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                  Your Listing
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onRequireAuth();
                      return;
                    }
                    onStartChat?.(board.id);
                  }}
                  className="flex items-center gap-2 rounded-lg bg-brand-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat with Seller
                </button>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Safety tip:</strong> Verify municipal hoarding permit copy &amp; structural stability certificate in chat before transferring advance rent. Never pay unverified registration fees to third-party brokers.
              </span>
            </div>
          </div>

          {/* Right booking calculator */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 lg:col-span-2">
            <div className="mb-3 flex items-baseline justify-between border-b pb-3">
              <div>
                <div className="text-2xl font-extrabold text-brand-900">{formatINR(board.monthly_price)}</div>
                <div className="text-xs text-slate-500">per month + 18% GST</div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${board.available ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                {board.available ? 'Available' : 'Booked'}
              </span>
            </div>

            {error && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleBook} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Campaign Name *</label>
                <input
                  required
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="e.g., Festive Launch 2026"
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Brand / Company</label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Your brand name"
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
              </div>

              {user && !user.phone && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Your Mobile / WhatsApp Number *
                  </label>
                  <input
                    required
                    type="tel"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border bg-white px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Duration</label>
                  <select
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full rounded-lg border bg-white px-2.5 py-2 text-sm"
                  >
                    {[1, 2, 3, 6, 9, 12].filter((m) => m >= (board.min_months || 1)).map((m) => (
                      <option key={m} value={m}>{m} {m === 1 ? 'Month' : 'Months'}</option>
                    ))}
                  </select>
                </div>
              </div>

              {board.category !== 'Digital LED' && board.printing_cost > 0 && (
                <label className="flex cursor-pointer items-center justify-between rounded-lg border bg-white p-2.5 text-xs">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={includePrinting}
                      onChange={(e) => setIncludePrinting(e.target.checked)}
                    />
                    Include Flex Printing &amp; Mounting
                  </span>
                  <span className="font-semibold text-slate-900">{formatINR(board.printing_cost)}</span>
                </label>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Notes (optional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Creative specs or installation timing"
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1.5 rounded-lg border bg-white p-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Media Rent ({months} mo)</span>
                  <span>{formatINR(rentSubtotal)}</span>
                </div>
                {printingTotal > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Printing &amp; Mounting</span>
                    <span>{formatINR(printingTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%)</span>
                  <span>{formatINR(gstAmount)}</span>
                </div>
                <div className="flex justify-between border-t pt-1.5 text-sm font-bold text-brand-900">
                  <span>Estimated Total</span>
                  <span>{formatINR(grandTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!board.available || loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                <Calendar className="h-4 w-4" />
                {!board.available ? 'Currently Booked' : loading ? 'Submitting Request...' : user ? 'Request Rental Booking' : 'Log in to Request Booking'}
              </button>

              <p className="text-center text-[11px] text-slate-500">
                Sent as <strong>Pending Approval</strong>. The seller verifies offline availability before locking the site.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
