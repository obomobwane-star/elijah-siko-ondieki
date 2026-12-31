import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { CheckCircle2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { Reveal } from '../components/MotionPrimitives';
import { db } from '../lib/firebase';
import { formatFirebaseError, makeDocId, safeUrl } from '../lib/utils';
import type { SubmissionType } from '../lib/types';

export const ContactPage: React.FC = () => {
  const { settings, locations, pageText } = usePortal();

  const [senderName, setSenderName] = useState('');
  const [contactChannel, setContactChannel] = useState('');
  const [submissionType, setSubmissionType] = useState<SubmissionType>('message');
  const [locationSlug, setLocationSlug] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (honeypot) {
      setSubmitted(true);
      return;
    }

    if (!senderName.trim() || !subject.trim() || !message.trim()) {
      setError('Please complete your name, subject, and message.');
      return;
    }

    const cleanedAttachment = attachmentUrl.trim() ? safeUrl(attachmentUrl) : '';
    if (attachmentUrl.trim() && !cleanedAttachment) {
      setError('Supporting photo/document URL must start with https:// or http://.');
      return;
    }

    setSubmitting(true);
    const id = makeDocId('msg');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'contactMessages', id), {
        senderName: senderName.trim().slice(0, 120),
        contactChannel: contactChannel.trim().slice(0, 160),
        submissionType,
        locationSlug: locationSlug.slice(0, 80),
        subject: subject.trim().slice(0, 180),
        message: message.trim().slice(0, 4000),
        attachmentUrl: cleanedAttachment.slice(0, 600),
        status: 'new',
        createdAt: now,
        updatedAt: now,
      });
      setSubmitted(true);
      setSenderName('');
      setContactChannel('');
      setSubject('');
      setMessage('');
      setAttachmentUrl('');
      setLocationSlug('');
    } catch (err) {
      setError(formatFirebaseError(err, 'submitting your message'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#8B5CF6] transition-colors min-h-[44px]';

  return (
    <div className="surface-ivory min-h-[85svh]">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
        <Reveal>
          <div className="mb-12">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#8B5CF6] font-semibold mb-3">
              {pageText('contact.eyebrow')}
            </p>
            <h1 className="type-display font-semibold text-[#111827] max-w-3xl mb-4">
              {pageText('contact.title')}
            </h1>
            <p className="text-base sm:text-lg text-[#6B7280] max-w-2xl leading-relaxed">
              {pageText('contact.intro')}
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left: Vibrant Gradient Office Dossier */}
          <aside className="lg:col-span-5 surface-ig-hero text-white rounded-3xl p-8 sm:p-10 shadow-xl space-y-8 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -right-16 w-48 h-48 rounded-full bg-[#C6A46A]/25 blur-3xl"
            />
            <div className="relative">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#F5ECD9] font-semibold mb-3">
                Constituency Office
              </p>
              <h2 className="type-editorial-serif text-2xl sm:text-3xl text-white mb-4">
                {pageText('contact.officeHeading')}
              </h2>
              <div className="h-[3px] w-14 rounded-full bg-[#C6A46A]" />
            </div>

            <div className="relative space-y-4 text-sm text-white/88">
              <p className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#F5ECD9] mt-0.5 shrink-0" />
                <span>{settings.officeLocation}</span>
              </p>
              <p className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#F5ECD9] mt-0.5 shrink-0" />
                {settings.contactEmail ? (
                  <span className="font-medium text-white">{settings.contactEmail}</span>
                ) : (
                  <span className="text-white/65">Official email address: Pending configuration</span>
                )}
              </p>
              <p className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#F5ECD9] mt-0.5 shrink-0" />
                {settings.contactPhone ? (
                  <span className="font-medium text-white">{settings.contactPhone}</span>
                ) : (
                  <span className="text-white/65">Official phone line: Pending configuration</span>
                )}
              </p>
            </div>

            <div className="relative pt-7 border-t border-white/18">
              <div className="flex items-center gap-2 mb-2.5 text-[#F5ECD9]">
                <ShieldCheck className="w-4 h-4" />
                <h3 className="text-[11px] uppercase tracking-[0.18em] font-semibold">
                  {pageText('contact.privacyHeading')}
                </h3>
              </div>
              <p className="text-sm text-white/75 leading-relaxed">
                {pageText('contact.privacyBody')}
              </p>
            </div>
          </aside>

          {/* Right: Crisp White Correspondence Form */}
          <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-3xl p-7 sm:p-10 shadow-sm">
            {submitted ? (
              <div className="py-12 text-center">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
                <h2 className="type-editorial-serif text-3xl text-[#111827] mb-3">
                  {pageText('contact.receivedTitle')}
                </h2>
                <p className="text-sm sm:text-base text-[#6B7280] max-w-md mx-auto mb-8 leading-relaxed">
                  {pageText('contact.receivedBody')}
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-3 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 transition-opacity min-h-[44px] shadow-ig-glow"
                >
                  Submit Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Spam honeypot */}
                <input
                  type="text"
                  name="website_url_hp"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                {error && (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-2">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-2">
                      Phone or Email (Optional, kept private)
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={contactChannel}
                      onChange={(e) => setContactChannel(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-2">
                      Submission Type *
                    </label>
                    <select
                      value={submissionType}
                      onChange={(e) => setSubmissionType(e.target.value as SubmissionType)}
                      className={inputClass}
                    >
                      <option value="message">General Message</option>
                      <option value="suggestion">Development Suggestion</option>
                      <option value="concern">Community Concern</option>
                      <option value="observation">Project Observation</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-2">
                      Location in Esise Ward
                    </label>
                    <select
                      value={locationSlug}
                      onChange={(e) => setLocationSlug(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Location (Optional)</option>
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.slug}>{loc.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-2">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-2">
                    Message Details *
                  </label>
                  <textarea
                    required
                    rows={5}
                    maxLength={4000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-2">
                    Supporting Photo / Document URL (Optional)
                  </label>
                  <input
                    type="url"
                    maxLength={600}
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity shadow-ig-glow min-h-[46px]"
                >
                  {submitting ? 'Submitting...' : pageText('contact.submitLabel')}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
