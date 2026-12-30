import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { makeDocId, safeUrl } from '../lib/utils';
import type { SubmissionType } from '../lib/types';

export const ContactPage: React.FC = () => {
  const { settings, locations } = usePortal();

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
      setError('Unable to submit your message right now. Please try again later.');
      try {
        handleFirestoreError(err, OperationType.CREATE, `contactMessages/${id}`);
      } catch {
        // Logged above
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="pb-8 border-b border-[#E4E9F2] mb-10">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          Public Community Engagement
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
          Contact &amp; Community Feedback
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl">
          Submit messages, development suggestions, community concerns, or project observations for review by the office. Personal contact details are kept strictly private and are never displayed publicly.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-7 md:p-9">
          {submitted ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto mb-3" />
              <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-2">
                Submission Received
              </h2>
              <p className="text-sm text-[#68738A] max-w-md mx-auto mb-6">
                Thank you. Your submission has been securely logged for administrative review.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-5 py-2.5 rounded-lg bg-[#1554C7] hover:bg-[#071B63] text-white text-xs font-semibold transition-colors"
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
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                    Phone or Email (Optional, kept private)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={contactChannel}
                    onChange={(e) => setContactChannel(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                    Submission Type *
                  </label>
                  <select
                    value={submissionType}
                    onChange={(e) => setSubmissionType(e.target.value as SubmissionType)}
                    className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                  >
                    <option value="message">General Message</option>
                    <option value="suggestion">Development Suggestion</option>
                    <option value="concern">Community Concern</option>
                    <option value="observation">Project Observation</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                    Location in Esise Ward
                  </label>
                  <select
                    value={locationSlug}
                    onChange={(e) => setLocationSlug(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                  >
                    <option value="">Select Location (Optional)</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.slug}>{loc.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                  Message Details *
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={4000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#17213A] mb-1.5">
                  Supporting Photo / Document URL (Optional)
                </label>
                <input
                  type="url"
                  maxLength={600}
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2.5 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-lg bg-[#E6007E] hover:bg-[#C8006D] text-white text-sm font-semibold disabled:opacity-60 transition-colors shadow-sm"
              >
                {submitting ? 'Submitting...' : 'Submit Message'}
              </button>
            </form>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-7">
            <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-4">
              Office Information
            </h2>
            <div className="space-y-3 text-sm text-[#17213A]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#E6007E] mt-0.5 shrink-0" />
                <span>{settings.officeLocation}</span>
              </p>
              {settings.contactEmail ? (
                <p>Email: <span className="font-medium text-[#1554C7]">{settings.contactEmail}</span></p>
              ) : (
                <p className="text-[#68738A]">Official email address: Pending configuration</p>
              )}
              {settings.contactPhone ? (
                <p>Phone: <span className="font-medium">{settings.contactPhone}</span></p>
              ) : (
                <p className="text-[#68738A]">Official phone line: Pending configuration</p>
              )}
            </div>
          </div>

          <div className="bg-navy-gradient rounded-xl shadow-md text-white p-7">
            <div className="flex items-center gap-2 mb-3 text-[#FF8ACA]">
              <ShieldCheck className="w-5 h-5" />
              <h3 className="text-xs uppercase tracking-[0.16em] font-sans font-semibold">
                Privacy Safeguard
              </h3>
            </div>
            <p className="text-sm text-white/85 leading-relaxed">
              Resident submissions are write-only for the public and can only be read or moderated by verified administrators. Names, phone numbers, and emails are never published on public pages.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
