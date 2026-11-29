import React, { useEffect, useState, useCallback } from 'react';
import {
  Megaphone, PlusCircle, MapPin, Calendar, Send,
  MessageCircle, X, CheckCircle2, Trash2
} from 'lucide-react';
import { api, formatINR } from '../api';

const CITIES = ['All India', 'Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad'];
const POST_CITIES = CITIES.filter((c) => c !== 'All India');
const FORMAT_OPTIONS = ['Hoarding', 'Digital LED', 'Unipole', 'Gantry', 'Bus Shelter', 'Mall Facade', 'Mixed Formats'];

export default function BulkCampaignsPanel({
  user,
  myBoards = [],
  onRequireAuth,
  onStartChat,
  onUserUpdated,
  onNotify
}) {
  const [view, setView] = useState('open'); // open | mine
  const [cityFilter, setCityFilter] = useState('All India');
  const [campaigns, setCampaigns] = useState([]);
  const [myCampaigns, setMyCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showPostForm, setShowPostForm] = useState(false);
  const [postForm, setPostForm] = useState({
    title: '',
    company_name: user?.company || '',
    city: 'Bengaluru',
    localities: '',
    formats: 'Hoarding',
    boards_needed: '5',
    total_budget: '500000',
    start_date: () => {
      const d = new Date();
      d.setDate(d.getDate() + 7);
      return d.toISOString().split('T')[0];
    },
    duration_months: '2',
    contact_phone: user?.phone || '',
    notes: ''
  });

  // Normalize default start_date once
  useEffect(() => {
    if (typeof postForm.start_date === 'function') {
      setPostForm((prev) => ({ ...prev, start_date: prev.start_date() }));
    }
  }, [postForm.start_date]);

  const [posting, setPosting] = useState(false);

  // Pitch modal state
  const [pitchTarget, setPitchTarget] = useState(null);
  const [pitchBoardId, setPitchBoardId] = useState('');
  const [pitchPrice, setPitchPrice] = useState('');
  const [pitchMessage, setPitchMessage] = useState('');
  const [pitching, setPitching] = useState(false);

  const loadOpenCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getCampaigns({
        city: cityFilter === 'All India' ? '' : cityFilter,
        status: 'Open'
      });
      setCampaigns(res.campaigns || []);
    } catch (err) {
      onNotify?.(err.message);
    } finally {
      setLoading(false);
    }
  }, [cityFilter, onNotify]);

  const loadMyCampaigns = useCallback(async () => {
    if (!user) {
      setMyCampaigns([]);
      return;
    }
    try {
      const res = await api.getMyCampaigns();
      setMyCampaigns(res.campaigns || []);
    } catch (err) {
      onNotify?.(err.message);
    }
  }, [user, onNotify]);

  useEffect(() => {
    loadOpenCampaigns();
  }, [loadOpenCampaigns]);

  useEffect(() => {
    loadMyCampaigns();
  }, [loadMyCampaigns]);

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setPosting(true);
    try {
      await api.createCampaign(postForm);
      if (user && !user.phone && postForm.contact_phone && onUserUpdated) {
        onUserUpdated({ ...user, phone: postForm.contact_phone.trim() });
      }
      setShowPostForm(false);
      setPostForm((prev) => ({
        ...prev,
        title: '',
        localities: '',
        notes: ''
      }));
      loadOpenCampaigns();
      loadMyCampaigns();
      setView('mine');
      onNotify?.('Bulk campaign requirement published! Media owners can now pitch boards.');
    } catch (err) {
      onNotify?.(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleSendPitch = async (e) => {
    e.preventDefault();
    if (!pitchTarget) return;
    setPitching(true);
    try {
      await api.pitchCampaign(pitchTarget.id, {
        billboard_id: pitchBoardId,
        proposed_price: Number(pitchPrice) || 0,
        message: pitchMessage
      });
      setPitchTarget(null);
      setPitchBoardId('');
      setPitchPrice('');
      setPitchMessage('');
      loadOpenCampaigns();
      onNotify?.('Pitch submitted! The advertiser can now review your board and message you.');
    } catch (err) {
      onNotify?.(err.message);
    } finally {
      setPitching(false);
    }
  };

  const handleToggleStatus = async (c) => {
    const nextStatus = c.status === 'Open' ? 'Closed' : 'Open';
    try {
      await api.updateCampaignStatus(c.id, nextStatus);
      loadOpenCampaigns();
      loadMyCampaigns();
      onNotify?.(`Campaign requirement marked ${nextStatus}`);
    } catch (err) {
      onNotify?.(err.message);
    }
  };

  const handleDeleteCampaign = async (id) => {
    if (!window.confirm('Delete this campaign requirement and its pitches?')) return;
    try {
      await api.deleteCampaign(id);
      loadOpenCampaigns();
      loadMyCampaigns();
      onNotify?.('Campaign requirement deleted');
    } catch (err) {
      onNotify?.(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white p-6 shadow-sm">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            <Megaphone className="h-3.5 w-3.5" /> Open EoI • Bulk OOH Campaigns
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-brand-900">
            Bulk Campaign Requests &amp; Media Pitches
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Need 5 or 10 hoardings across a city? Post one campaign brief with your budget and dates, and let verified media owners pitch their available boards directly.
          </p>
        </div>

        <button
          onClick={() => (user ? setShowPostForm(true) : onRequireAuth())}
          className="flex items-center gap-2 rounded-xl bg-brand-900 px-5 py-3 text-sm font-bold text-white shadow hover:bg-slate-800"
        >
          <PlusCircle className="h-4 w-4 text-amber-300" />
          Post Campaign Requirement
        </button>
      </div>

      {/* Sub-tabs & City Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setView('open')}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              view === 'open' ? 'bg-brand-900 text-white' : 'border bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Open Requirements ({campaigns.length})
          </button>
          <button
            onClick={() => {
              if (!user) {
                onRequireAuth();
                return;
              }
              setView('mine');
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              view === 'mine' ? 'bg-brand-900 text-white' : 'border bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            My Posted Briefs ({myCampaigns.length})
          </button>
        </div>

        {view === 'open' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Filter city:</span>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-700"
            >
              {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* OPEN REQUIREMENTS BOARD */}
      {view === 'open' && (
        loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-48 animate-pulse rounded-2xl border bg-white" />)}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="rounded-2xl border bg-white p-12 text-center">
            <p className="text-base font-bold text-slate-800">
              No open bulk campaign requests {cityFilter !== 'All India' ? `in ${cityFilter}` : 'yet'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Advertisers can post a multi-board requirement and receive pitches from local sellers.
            </p>
            <button
              onClick={() => (user ? setShowPostForm(true) : onRequireAuth())}
              className="mt-4 rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Post the First Campaign Brief
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {campaigns.map((c) => {
              const isMine = user && user.id === c.buyer_id;
              return (
                <div key={c.id} className="flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          OPEN EoI • {c.boards_needed} {c.boards_needed === 1 ? 'Board' : 'Boards'}
                        </span>
                        <h3 className="mt-2 text-lg font-bold text-slate-900">{c.title}</h3>
                        <p className="text-xs font-medium text-slate-500">
                          {c.company_name || c.buyer_name}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-extrabold text-brand-900">
                          {formatINR(c.total_budget)}
                        </div>
                        <div className="text-[11px] text-slate-500">Total Budget</div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium">
                        <MapPin className="h-3.5 w-3.5 text-brand-600" />
                        {c.city}{c.localities ? ` (${c.localities})` : ''}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium">
                        Format: {c.formats}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium">
                        <Calendar className="h-3.5 w-3.5" />
                        Starts {c.start_date} • {c.duration_months} mo
                      </span>
                    </div>

                    {c.notes && (
                      <p className="mt-3 text-xs leading-relaxed text-slate-600">{c.notes}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t pt-3">
                    <span className="text-xs font-semibold text-slate-500">
                      {c.pitch_count || 0} {c.pitch_count === 1 ? 'seller pitch' : 'seller pitches'} received
                    </span>
                    {isMine ? (
                      <button
                        onClick={() => setView('mine')}
                        className="rounded-lg border border-brand-900 px-3 py-1.5 text-xs font-semibold text-brand-900 hover:bg-brand-50"
                      >
                        View Incoming Pitches
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (!user) {
                            onRequireAuth();
                            return;
                          }
                          setPitchTarget(c);
                          setPitchBoardId(myBoards[0]?.id || '');
                          setPitchPrice(myBoards[0]?.monthly_price ? String(myBoards[0].monthly_price) : '');
                        }}
                        className="flex items-center gap-1.5 rounded-lg bg-brand-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Send className="h-3.5 w-3.5" /> Pitch Your Board
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* MY POSTED CAMPAIGNS & INCOMING PITCHES */}
      {view === 'mine' && (
        myCampaigns.length === 0 ? (
          <div className="rounded-2xl border bg-white p-10 text-center text-sm text-slate-500">
            You haven&apos;t posted any bulk campaign briefs yet. Click <strong>Post Campaign Requirement</strong> above to invite seller pitches.
          </div>
        ) : (
          <div className="space-y-4">
            {myCampaigns.map((c) => (
              <div key={c.id} className="rounded-2xl border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        c.status === 'Open' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {c.status}
                      </span>
                      <span className="text-xs text-slate-500">{c.city} • {c.boards_needed} boards • {c.formats}</span>
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-slate-900">{c.title}</h3>
                    <p className="text-xs text-slate-600">
                      Budget: <strong>{formatINR(c.total_budget)}</strong> • Starts {c.start_date} ({c.duration_months} mo)
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleStatus(c)}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark {c.status === 'Open' ? 'Closed' : 'Open'}
                    </button>
                    <button
                      onClick={() => handleDeleteCampaign(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Seller Pitches ({c.pitches?.length || 0})
                  </h4>
                  {!c.pitches || c.pitches.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                      No seller pitches yet. Media owners in {c.city} can see your requirement on the Open EoI board.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {c.pitches.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-slate-50 p-3.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-slate-900">{p.seller_name}</span>
                              {p.proposed_price > 0 && (
                                <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                                  Quote: {formatINR(p.proposed_price)}/mo
                                </span>
                              )}
                            </div>
                            {p.billboard_title && (
                              <div className="mt-0.5 text-xs font-semibold text-brand-700">
                                Pitched Board: {p.billboard_title} ({p.billboard_locality}, {p.billboard_city} • {p.billboard_width}×{p.billboard_height} ft)
                              </div>
                            )}
                            <p className="mt-1 text-xs text-slate-600">{p.message}</p>
                          </div>

                          {p.billboard_id && (
                            <button
                              onClick={() => onStartChat?.(p.billboard_id)}
                              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Chat with Seller
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* POST CAMPAIGN MODAL */}
      {showPostForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-brand-900">Post Bulk Campaign Requirement</h2>
                <p className="text-xs text-slate-500">Invite pitches from verified OOH sellers in your target city.</p>
              </div>
              <button onClick={() => setShowPostForm(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCampaign} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Campaign Requirement Title *</label>
                <input
                  required
                  value={postForm.title}
                  onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                  placeholder="e.g., 10 Hoardings Across Outer Ring Road for Diwali Launch"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Brand / Company</label>
                  <input
                    value={postForm.company_name}
                    onChange={(e) => setPostForm({ ...postForm, company_name: e.target.value })}
                    placeholder="Your brand or agency name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Target City *</label>
                  <select
                    value={postForm.city}
                    onChange={(e) => setPostForm({ ...postForm, city: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {POST_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Preferred Localities</label>
                  <input
                    value={postForm.localities}
                    onChange={(e) => setPostForm({ ...postForm, localities: e.target.value })}
                    placeholder="e.g., Indiranagar, Koramangala, Bellandur"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Preferred Format *</label>
                  <select
                    value={postForm.formats}
                    onChange={(e) => setPostForm({ ...postForm, formats: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {FORMAT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Boards Needed *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={postForm.boards_needed}
                    onChange={(e) => setPostForm({ ...postForm, boards_needed: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Total Budget (₹) *</label>
                  <input
                    type="number"
                    min="10000"
                    required
                    value={postForm.total_budget}
                    onChange={(e) => setPostForm({ ...postForm, total_budget: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={typeof postForm.start_date === 'string' ? postForm.start_date : ''}
                    onChange={(e) => setPostForm({ ...postForm, start_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Months</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={postForm.duration_months}
                    onChange={(e) => setPostForm({ ...postForm, duration_months: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Campaign Brief &amp; Requirements</label>
                <textarea
                  rows={3}
                  value={postForm.notes}
                  onChange={(e) => setPostForm({ ...postForm, notes: e.target.value })}
                  placeholder="Mention lighting requirements, minimum size, GST billing terms, or printing needs..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posting}
                  className="rounded-lg bg-brand-900 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {posting ? 'Publishing...' : 'Publish Requirement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PITCH BOARD MODAL */}
      {pitchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-brand-900">Pitch Your Board</h2>
                <p className="text-xs text-slate-500">
                  Responding to: <strong>{pitchTarget.title}</strong> ({pitchTarget.city})
                </p>
              </div>
              <button onClick={() => setPitchTarget(null)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendPitch} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Attach One of Your Listed Billboards (recommended)
                </label>
                <select
                  value={pitchBoardId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPitchBoardId(id);
                    const found = myBoards.find((b) => b.id === id);
                    if (found) setPitchPrice(String(found.monthly_price));
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Custom multi-board inventory proposal (no single board attached)</option>
                  {myBoards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} — {b.locality}, {b.city} ({formatINR(b.monthly_price)}/mo)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Proposed Monthly Rate (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1000"
                  value={pitchPrice}
                  onChange={(e) => setPitchPrice(e.target.value)}
                  placeholder="e.g., 95000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pitch Message *
                </label>
                <textarea
                  required
                  rows={3}
                  value={pitchMessage}
                  onChange={(e) => setPitchMessage(e.target.value)}
                  placeholder="Share availability dates, exact landmark visibility, permit status, and package discounts..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setPitchTarget(null)}
                  className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pitching}
                  className="rounded-lg bg-brand-900 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {pitching ? 'Sending...' : 'Submit Pitch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
