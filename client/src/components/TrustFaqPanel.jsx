import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';

const FAQS = [
  {
    category: 'Permissions & Safety',
    q: 'Who is responsible for municipal hoarding permissions and structural safety?',
    a: 'The media owner or agency erecting the billboard is responsible for holding valid municipal corporation outdoor advertising permissions (such as BBMP, BMC, MCD, or local Nagar Nigam licences), paying applicable municipal licence fees, and maintaining a certified structural stability report. Every listing on BoardBazaar displays its Owner Type and Permit Status (Verified Permit or Self-Declared). Buyers should always request a copy of the active municipal permit inside BoardBazaar Chat before making any rental payment.'
  },
  {
    category: 'Billing & Contracts',
    q: 'How are 18% GST invoices and rental agreements handled?',
    a: 'Outdoor advertising space rentals in India attract 18% GST under standard commercial advertising rules. BoardBazaar automatically calculates the 18% GST estimate on every listing so there are no hidden surprises. The formal tax invoice (with GSTIN) and written campaign/lease agreement are executed directly between the verified media owner/agency and the advertiser (or landlord for raw rooftop/plot leases), with rent typically paid via traceable NEFT/RTGS/UPI bank transfers.'
  },
  {
    category: 'Printing & Operations',
    q: 'Who covers flex printing, mounting, and electricity for lit or Digital LED boards?',
    a: 'Flex or vinyl printing and physical mounting are billed separately as a one-time production charge (shown clearly in the booking calculator whenever applicable). For Frontlit, Backlit, and Digital LED displays, routine electricity consumption and illumination hours (typically dusk to 11 PM or 24×7 for LEDs) are normally included in the monthly media rent unless explicitly specified otherwise in the site description. Always confirm lighting hours and power backup in chat before booking.'
  },
  {
    category: 'Rooftop & Landowners',
    q: 'How do rooftop, building, or highway plot leases work for raw spaces?',
    a: 'If you submit a rooftop, commercial wall, or roadside plot under "Offer Rooftop / Plot", BoardBazaar tracks your verification status (Submitted → Reviewing → Verified). Once verified and matched with an OOH media agency, a registered lease agreement defines the monthly rent, escalation clause, electricity sub-meter terms, structural load safety, and advance notice required for maintenance staff to access the terrace.'
  },
  {
    category: 'Privacy & Contact',
    q: 'Why is the seller phone number hidden until chat?',
    a: 'To protect property owners and media agencies from spam calls and fake brokers, BoardBazaar keeps mobile numbers private by default. Buyers start a conversation securely inside the Chats tab, and the seller decides when to unlock direct WhatsApp chat with one click (and can revoke access at any time).'
  },
  {
    category: 'Fraud Prevention',
    q: 'How do I protect myself from fake brokers or advance-fee scams?',
    a: 'BoardBazaar never asks property owners or advertisers to pay "registration fees", "inspection charges", or "advance security deposits" to personal UPI IDs. Always inspect the hoarding site physically (or request a live timestamped video via chat), verify the owner’s GST/property ownership documents, and execute a written rental agreement before transferring money.'
  }
];

export default function TrustFaqPanel({ onOpenPrivacy }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
          <HelpCircle className="h-3.5 w-3.5" /> OOH Trust, Compliance &amp; FAQ
        </span>
        <h1 className="mt-2 text-2xl font-extrabold text-brand-900">
          Everything You Should Know Before Booking or Leasing Outdoor Media
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Clear answers on municipal permissions, 18% GST invoicing, printing &amp; electricity, and safe transactions across India.
        </p>
      </div>

      {/* Anti-Fraud Safety Banner */}
      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
          <div>
            <h2 className="text-base font-extrabold text-amber-950">
              Anti-Fraud Safety Tip for Property Owners &amp; Advertisers
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-amber-900">
              Never pay <strong>&ldquo;registration fees&rdquo;</strong>, <strong>&ldquo;file processing charges&rdquo;</strong>, or <strong>&ldquo;advance security deposits&rdquo;</strong> to unverified third parties or callers promising guaranteed billboard rent. BoardBazaar does not charge upfront registration fees to list hoardings or rooftops. Always verify municipal permits, ownership documents, and sign a written agreement before any bank transfer.
            </p>
          </div>
        </div>
      </div>

      {/* Accordion FAQs */}
      <div className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
        {FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.q} className="p-5">
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                className="flex w-full items-start justify-between gap-4 text-left"
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                    {item.category}
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-slate-900">{item.q}</h3>
                </div>
                {isOpen ? (
                  <ChevronUp className="mt-1 h-5 w-5 shrink-0 text-slate-500" />
                ) : (
                  <ChevronDown className="mt-1 h-5 w-5 shrink-0 text-slate-500" />
                )}
              </button>
              {isOpen && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Compliance Footer Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-emerald-600" />
          <div>
            <div className="font-bold text-slate-900">Data Protection &amp; Grievance Redressal</div>
            <div className="text-xs text-slate-500">
              Read how BoardBazaar handles your account, phone privacy, and DPDP data deletion requests.
            </div>
          </div>
        </div>
        <button
          onClick={onOpenPrivacy}
          className="rounded-lg bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          View Privacy Policy (/privacy)
        </button>
      </div>
    </div>
  );
}
