import React, { useEffect, useState, useRef, useCallback } from 'react';
import { MessageCircle, Send, Lock, Unlock, ExternalLink, ArrowLeft } from 'lucide-react';
import { api, formatINR } from '../api';

function buildWhatsAppUrl(phone, title, city) {
  const digits = String(phone || '').replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(
    `Hi, we connected on BoardBazaar regarding "${title}" (${city}). Let's discuss booking details.`
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

export default function ChatPanel({ user, initialConversationId, onNotify }) {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(initialConversationId || null);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [waInput, setWaInput] = useState('');
  const [sending, setSending] = useState(false);
  const [updatingWa, setUpdatingWa] = useState(false);
  const bottomRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const { conversations: list } = await api.getChats();
      setConversations(list);
      if (!selectedId && list.length > 0 && window.innerWidth >= 768) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      onNotify?.(err.message);
    }
  }, [selectedId, onNotify]);

  const loadMessages = useCallback(async (convId) => {
    if (!convId) return;
    try {
      const data = await api.getChatMessages(convId);
      setActiveConv(data.conversation);
      setMessages(data.messages);
      if (data.conversation.seller_whatsapp) {
        setWaInput((prev) => prev || data.conversation.seller_whatsapp);
      }
    } catch (err) {
      onNotify?.(err.message);
    }
  }, [onNotify]);

  useEffect(() => {
    if (initialConversationId) setSelectedId(initialConversationId);
  }, [initialConversationId]);

  useEffect(() => {
    loadConversations();
    const timer = setInterval(loadConversations, 8000);
    return () => clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId) {
      setActiveConv(null);
      setMessages([]);
      return;
    }
    setWaInput('');
    loadMessages(selectedId);
    const timer = setInterval(() => loadMessages(selectedId), 3000);
    return () => clearInterval(timer);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !selectedId) return;
    setSending(true);
    try {
      const { message } = await api.sendChatMessage(selectedId, text.trim());
      setMessages((prev) => [...prev, message]);
      setText('');
      loadConversations();
    } catch (err) {
      onNotify?.(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleWhatsAppToggle = async (approve) => {
    if (!activeConv) return;
    setUpdatingWa(true);
    try {
      const { conversation } = await api.setWhatsAppAccess(activeConv.id, approve, waInput);
      setActiveConv(conversation);
      loadConversations();
      onNotify?.(approve ? 'WhatsApp access granted to this buyer!' : 'WhatsApp access revoked.');
    } catch (err) {
      onNotify?.(err.message);
    } finally {
      setUpdatingWa(false);
    }
  };

  const isSeller = activeConv && activeConv.seller_id === user.id;

  return (
    <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
      <div className="grid min-h-[560px] grid-cols-1 md:grid-cols-12">
        {/* Left: Inbox List */}
        <div className={`border-r md:col-span-4 ${selectedId ? 'hidden md:block' : 'block'}`}>
          <div className="border-b bg-slate-50 px-4 py-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-brand-900">
              <MessageCircle className="h-4 w-4" /> Inbox ({conversations.length})
            </h2>
          </div>

          {conversations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No chats yet. Open any billboard and click <strong>Chat with Seller</strong> to start a conversation.
            </div>
          ) : (
            <div className="divide-y max-h-[520px] overflow-y-auto">
              {conversations.map((c) => {
                const amSeller = c.seller_id === user.id;
                const otherName = amSeller ? c.buyer_name : c.seller_name;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full p-3.5 text-left transition hover:bg-slate-50 ${
                      selectedId === c.id ? 'bg-brand-50/70 border-l-4 border-brand-600' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-sm text-slate-900">{otherName}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        amSeller ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {amSeller ? 'Buyer Enquiry' : 'Seller'}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-slate-700">
                      {c.billboard_title}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{c.last_message || 'Start chatting...'}</span>
                      {c.whatsapp_approved && (
                        <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          WhatsApp On
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Chat */}
        <div className={`flex flex-col md:col-span-8 ${!selectedId ? 'hidden md:flex' : 'flex'}`}>
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-slate-400">
              <MessageCircle className="mb-2 h-10 w-10" />
              <p className="text-sm font-medium">Select a conversation to view messages</p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between gap-3 border-b bg-slate-50 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    onClick={() => setSelectedId(null)}
                    className="rounded-lg p-1 text-slate-600 hover:bg-slate-200 md:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900">
                      {isSeller ? activeConv.buyer_name : activeConv.seller_name}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {activeConv.billboard_title} • {activeConv.billboard_city} • {formatINR(activeConv.billboard_price)}/mo
                    </div>
                  </div>
                </div>
              </div>

              {/* Seller-Controlled WhatsApp Access Bar */}
              <div className="border-b bg-emerald-50/60 px-4 py-2.5">
                {isSeller ? (
                  activeConv.whatsapp_approved ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                        <Unlock className="h-3.5 w-3.5" />
                        WhatsApp unlocked for this buyer ({activeConv.seller_whatsapp})
                      </span>
                      <button
                        disabled={updatingWa}
                        onClick={() => handleWhatsAppToggle(false)}
                        className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                      >
                        Revoke Access
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700">
                        Happy with this buyer? Unlock direct WhatsApp chat:
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          value={waInput}
                          onChange={(e) => setWaInput(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-36 rounded-lg border bg-white px-2 py-1 text-xs"
                        />
                        <button
                          disabled={updatingWa}
                          onClick={() => handleWhatsAppToggle(true)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {updatingWa ? 'Saving...' : 'Allow WhatsApp Chat'}
                        </button>
                      </div>
                    </div>
                  )
                ) : activeConv.whatsapp_approved && activeConv.seller_whatsapp ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                      <Unlock className="h-3.5 w-3.5" />
                      Seller approved direct WhatsApp chat!
                    </span>
                    <a
                      href={buildWhatsAppUrl(
                        activeConv.seller_whatsapp,
                        activeConv.billboard_title,
                        activeConv.billboard_city
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                    >
                      Continue on WhatsApp <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    Chat securely here first — the seller can unlock direct WhatsApp chat once you connect.
                  </div>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50/50 p-4 max-h-[380px]">
                {messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Send your first message — ask about availability, sightline photos, or monthly rates.
                  </div>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === user.id;
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                            mine
                              ? 'rounded-br-sm bg-brand-900 text-white'
                              : 'rounded-bl-sm border bg-white text-slate-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.body}</p>
                          <div className={`mt-1 text-[10px] ${mine ? 'text-slate-300' : 'text-slate-400'}`}>
                            {new Date(m.created_at).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Message Composer */}
              <form onSubmit={handleSend} className="flex items-center gap-2 border-t bg-white p-3">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
