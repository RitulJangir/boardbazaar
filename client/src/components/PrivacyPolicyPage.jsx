import React from 'react';
import { Shield, Mail, ArrowLeft, Lock, Trash2 } from 'lucide-react';

export default function PrivacyPolicyPage({ onBack }) {
  const supportEmail = 'startupbillboard@gmail.com';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Back to BoardBazaar Marketplace
        </button>
        <span className="text-xs text-slate-500">Last updated: December 2026</span>
      </div>

      <div className="rounded-2xl border bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="border-b pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            <Shield className="h-3.5 w-3.5" /> India DPDP-Aligned Privacy Notice
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-brand-900">
            BoardBazaar Privacy Policy
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            BoardBazaar (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) operates an online Indian outdoor advertising (OOH) and hoarding rental marketplace. This policy explains what personal data we collect, how we use and protect it, and how you can access or delete your information under India&apos;s Digital Personal Data Protection (DPDP) framework.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-brand-900">1. Personal Data We Collect</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li><strong>Account &amp; Authentication Details:</strong> Your full name, email address, and profile avatar when you register with email/password or sign in using Google OAuth 2.0.</li>
            <li><strong>Contact Information:</strong> Your mobile or WhatsApp number (provided voluntarily when posting a billboard, registering a rooftop/plot, confirming a booking, or enabling WhatsApp access in chat).</li>
            <li><strong>Listing &amp; Property Details:</strong> Billboard dimensions, city, locality, landmarks, map pin coordinates, monthly rent, permit declaration, site photos, and raw property details submitted by landowners.</li>
            <li><strong>Marketplace Communications:</strong> Messages exchanged inside BoardBazaar&apos;s buyer–seller chat, campaign booking details, and bulk campaign requirements/pitches.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-brand-900">2. How We Use Your Data</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>To authenticate your account securely and enable you to list, search, map, chat, pitch, and book outdoor advertising spaces.</li>
            <li>To send transactional email alerts when you receive a new buyer message, rental booking, or campaign pitch.</li>
            <li>To protect your contact privacy: seller mobile numbers remain hidden by default and are shared with a specific buyer <strong>only</strong> when the seller explicitly enables WhatsApp access inside a chat thread.</li>
            <li>We do <strong>not</strong> sell, rent, or trade your personal phone number or email address to third-party telemarketers or data brokers.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-brand-900">3. Infrastructure &amp; Third-Party Services</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            To run BoardBazaar reliably, we use trusted service providers solely for hosting, maps, notifications, and authentication: Google Sign-In (identity verification), Neon PostgreSQL (database storage), ImageKit (billboard photo hosting), OpenStreetMap (map tiles), Brevo (transactional email alerts), and Render (application hosting). Passwords for email accounts are stored using one-way cryptographic hashing (bcrypt), and traffic is encrypted over HTTPS.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-brand-900">4. Your Rights (Access, Correction &amp; Deletion)</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
            <div className="rounded-xl border bg-slate-50 p-4 text-sm text-slate-700">
              <div className="flex items-center gap-1.5 font-bold text-brand-900">
                <Lock className="h-4 w-4 text-emerald-600" /> Access &amp; Control
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                You may review, edit, or delete your billboard listings, property submissions, and campaign briefs anytime inside your dashboard, and revoke WhatsApp access per chat thread with one click.
              </p>
            </div>
            <div className="rounded-xl border bg-slate-50 p-4 text-sm text-slate-700">
              <div className="flex items-center gap-1.5 font-bold text-brand-900">
                <Trash2 className="h-4 w-4 text-rose-600" /> Account &amp; Data Deletion
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                To request permanent deletion of your account and associated personal data, email us from your registered email address. Verified deletion requests are completed within 7 working days.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-brand-200 bg-slate-50 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-brand-900">
            <Mail className="h-4 w-4 text-brand-600" /> Grievance Officer &amp; Support Contact
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            For privacy questions, data correction/erasure requests, or to report suspicious listings or fraud:
          </p>
          <div className="mt-2 text-sm font-semibold text-brand-900">
            Email:{' '}
            <a href={`mailto:${supportEmail}`} className="text-brand-600 underline">
              {supportEmail}
            </a>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            BoardBazaar Marketplace • India • Response SLA: Within 48 business hours.
          </p>
        </section>
      </div>
    </div>
  );
}
