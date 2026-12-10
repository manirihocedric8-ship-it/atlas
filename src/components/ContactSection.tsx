import React, { useState } from 'react';
import { Phone, Mail, MapPin, Clock, MessageCircle, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { validateRwandaPhone } from '../utils/formatters.ts';
import { saveInquiryToFirestore } from '../services/firestoreSync.ts';

export const ContactSection: React.FC = () => {
  const { settings } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Product Inquiries & Orders');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    if (!name.trim() || !email.trim() || !message.trim()) {
      setErrorMsg('Please complete your name, email, and message.');
      return;
    }

    if (phone.trim() && !validateRwandaPhone(phone.trim())) {
      setErrorMsg('Please enter a valid phone number (e.g. 0788123456).');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          subject,
          message: message.trim()
        })
      }).catch(() => null);

      if (!res || res.status === 404) {
        await saveInquiryToFirestore({
          id: `inq-${Date.now()}`,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          subject,
          message: message.trim(),
          created_at: new Date().toISOString()
        });
        setSuccessMsg('Inquiry sent! Our Kigali showroom team will respond promptly.');
        setName('');
        setEmail('');
        setPhone('');
        setMessage('');
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit inquiry');

      // Save inquiry to Firebase Firestore
      saveInquiryToFirestore({
        id: data.inquiry?.id || `inq-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        subject,
        message: message.trim(),
        created_at: new Date().toISOString()
      }).catch((e) => console.warn('Firestore inquiry save:', e));

      setSuccessMsg(data.message || 'Inquiry sent! Our Kigali showroom team will respond promptly.');
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Submission failed. Please try again or WhatsApp us.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappNum = (settings.whatsapp || settings.phone || '250784712373').startsWith('250')
    ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '')
    : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`;

  return (
    <section id="contact" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-bold uppercase tracking-wider">
            <span>Customer Care & Showroom</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Visit {settings.business_name || 'Atlas Store Ltd'} or Inquire for Delivery
          </h2>
          <p className="text-sm text-slate-600">
            Led by <strong>{settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)'}</strong>, our showroom team at Cartier Mateus (Legacy Mateus Building F1 Room 04) assists with retail purchases, wholesale orders, and after-sales warranty support.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Contact Channels & Location */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">
                  {settings.business_name || 'Atlas Store Ltd'} — Showroom & Contacts
                </h3>
                <p className="text-xs text-orange-700 font-semibold mt-0.5">
                  Owner: {settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)'}
                </p>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <MapPin className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Physical Store Location</div>
                  <div className="text-slate-600 leading-relaxed mt-0.5">
                    {settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <Clock className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Opening Hours</div>
                  <div className="text-slate-600 mt-0.5">
                    {settings.opening_hours || 'Mon – Sat: 08:00 – 20:30 | Sun: 10:00 – 17:00'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <Phone className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Phone & Call Help Lines</div>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <a
                      href={`tel:+${(settings.phone || '0784712373').startsWith('250') ? (settings.phone || '0784712373').replace(/[^0-9]/g, '') : `250${(settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`}`}
                      className="text-orange-600 hover:text-orange-700 font-mono font-bold text-sm"
                    >
                      {settings.phone || '0784712373'}
                    </a>
                    {(settings.secondary_phone || '0787392648') && (
                      <>
                        <span className="text-slate-400">/</span>
                        <a
                          href={`tel:+250${(settings.secondary_phone || '0787392648').replace(/^0/, '').replace(/[^0-9]/g, '')}`}
                          className="text-orange-600 hover:text-orange-700 font-mono font-bold text-sm"
                        >
                          {settings.secondary_phone || '0787392648'}
                        </a>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">Available for orders, wholesale calls & WhatsApp</div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <Mail className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">Official Emails</div>
                  <a
                    href={`mailto:${settings.email || 'atlasstoreltd@gmail.com'}`}
                    className="block text-orange-600 hover:text-orange-700 font-mono font-semibold"
                  >
                    {settings.email || 'atlasstoreltd@gmail.com'}
                  </a>
                  {(settings.secondary_email || 'lambertmwizerwa95@gmail.com') && (
                    <a
                      href={`mailto:${settings.secondary_email || 'lambertmwizerwa95@gmail.com'}`}
                      className="block text-slate-700 hover:text-orange-700 font-mono font-semibold"
                    >
                      {settings.secondary_email || 'lambertmwizerwa95@gmail.com'}
                    </a>
                  )}
                </div>
              </div>

              {/* Social Accounts */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Instagram</div>
                  <div className="font-bold text-slate-900 mt-0.5">{settings.instagram || 'atlas store ltd'}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">X (Twitter)</div>
                  <div className="font-bold text-slate-900 mt-0.5">{settings.x_handle || 'altlas store ltd'}</div>
                </div>
              </div>

              {/* Payment Details Box */}
              <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl space-y-1 text-xs">
                <div className="font-bold text-orange-950 flex items-center justify-between">
                  <span>MTN MoMo & Airtel Payment:</span>
                  <span className="text-[10px] bg-orange-200 text-orange-800 px-1.5 py-0.2 rounded font-bold">VERIFIED</span>
                </div>
                <div className="font-mono font-bold text-orange-700 text-sm">
                  {settings.momo_number || '0784712373'}
                </div>
                <div className="text-[11px] text-slate-700">
                  Name: <strong>{settings.momo_name || 'Mwizerwa Lambert / Atlas Store Ltd'}</strong>
                </div>
              </div>

              {/* Direct WhatsApp & Gmail Action Buttons */}
              <div className="pt-1 space-y-2">
                <a
                  href={`https://wa.me/${whatsappNum}?text=Hello%20Atlas%20Store%20Ltd%2C%20I%20would%20like%20to%20inquire%20about%20your%20products%20and%20delivery%20in%20Kigali.`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp ({settings.whatsapp || settings.phone || '0784712373'})</span>
                </a>

                <a
                  href={`mailto:${settings.email || 'atlasstoreltd@gmail.com'}?subject=Atlas%20Store%20Ltd%20Inquiry%20%26%20Order&body=Hello%20Atlas%20Store%20Ltd%2C%20I%20am%20inquiring%20about%20appliances%20and%20delivery%20in%20Kigali.`}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 transition-colors flex items-center justify-center gap-2 shadow-2xs"
                >
                  <Mail className="w-4 h-4 text-[#EA4335]" />
                  <span>Email via Gmail ({settings.email || 'atlasstoreltd@gmail.com'})</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Contact Form */}
          <div className="lg:col-span-7">
            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-4">Send Us a Direct Message</h3>

              {successMsg && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 font-medium mb-1">Your Full Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Marie Claire Uwera"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-medium mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. marie.uwera@gmail.com"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 font-medium mb-1">Phone Number (MTN / Airtel)</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0788 123 456"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-medium mb-1">Subject</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-orange-500 focus:bg-white transition-colors cursor-pointer"
                    >
                      <option value="Product Inquiries & Orders">Product Inquiries & Orders</option>
                      <option value="Corporate / Bulk Quotation">Corporate / Bulk Quotation</option>
                      <option value="Warranty & Technical Support">Warranty & Technical Support</option>
                      <option value="Gas Refill & Commercial Delivery">Gas Refill & Commercial Delivery</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Your Message / Specifications *</label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us what equipment you need, quantity, and delivery location..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:bg-white transition-colors resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSubmitting ? 'Sending Message...' : 'Submit Inquiry to Atlas Store'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
