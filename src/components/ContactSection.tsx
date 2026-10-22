import React, { useState } from 'react';
import { Phone, Mail, MapPin, Clock, MessageCircle, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { validateRwandaPhone } from '../utils/formatters.ts';

export const ContactSection: React.FC = () => {
  const { t, settings } = useApp();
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
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit inquiry');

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

  const whatsappNum = (settings.whatsapp || '250788900100').replace(/[^0-9]/g, '');

  return (
    <section id="contact" className="py-16 lg:py-24 bg-[#091120] border-b border-[#1E2E48]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-12 space-y-2">
          <div className="text-xs uppercase tracking-wider text-[#E5890A] font-semibold">
            Get in Touch
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Visit Our Showroom or Send an Inquiry
          </h2>
          <p className="text-sm text-slate-300">
            Our technology specialists in Kigali are available 6 days a week to assist with individual purchases, corporate quotes, and after-sales service.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Contact Channels & Location */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-6 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-5">
              <h3 className="text-base font-bold text-white pb-3 border-b border-[#1C2C45]">
                Showroom Coordinates
              </h3>

              <div className="flex items-start gap-3.5 text-xs">
                <MapPin className="w-5 h-5 text-[#E5890A] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Physical Location</div>
                  <div className="text-slate-300 leading-relaxed">
                    {settings.address || 'CHIC Building, Ground Floor Suite G-12, KN 2 St, Nyarugenge, Kigali, Rwanda'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <Clock className="w-5 h-5 text-[#E5890A] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Showroom Hours</div>
                  <div className="text-slate-300">
                    {settings.opening_hours || 'Mon – Sat: 08:00 – 20:30 | Sun: 10:00 – 17:00'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <Phone className="w-5 h-5 text-[#E5890A] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Direct Phone Support</div>
                  <a href={`tel:${settings.phone || '+250788900100'}`} className="text-slate-300 hover:text-white font-mono">
                    {settings.phone || '+250 788 900 100'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-xs">
                <Mail className="w-5 h-5 text-[#E5890A] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Email Address</div>
                  <a href={`mailto:${settings.email || 'info@atlasstore.rw'}`} className="text-slate-300 hover:text-white font-mono">
                    {settings.email || 'info@atlasstore.rw'}
                  </a>
                </div>
              </div>

              {/* Direct WhatsApp Action Button */}
              <div className="pt-2">
                <a
                  href={`https://wa.me/${whatsappNum}?text=Hello%20Atlas%20Store%2C%20I%20would%20like%20to%20inquire%20about%20your%20products%20and%20services.`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 px-4 rounded-xl font-semibold text-xs text-emerald-300 bg-[#0E281E] hover:bg-[#143B2C] border border-emerald-900/60 transition-colors flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp Directly</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Contact Form */}
          <div className="lg:col-span-7">
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D1524] border border-[#1E2E48]">
              <h3 className="text-base font-bold text-white mb-4">Send Us a Direct Message</h3>

              {successMsg && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="mb-4 p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Your Full Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Marie Claire Uwera"
                      className="w-full px-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. marie.uwera@gmail.com"
                      className="w-full px-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Phone Number (MTN / Airtel)</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0788 123 456"
                      className="w-full px-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Subject</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white focus:outline-none focus:border-[#E5890A]"
                    >
                      <option value="Product Inquiries & Orders">Product Inquiries & Orders</option>
                      <option value="Corporate / Bulk Quotation">Corporate / Bulk Quotation</option>
                      <option value="Warranty & Technical Support">Warranty & Technical Support</option>
                      <option value="Supplier Partnership">Supplier Partnership</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Your Message / Specifications *</label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Provide details about the equipment or assistance you need..."
                    className="w-full px-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSubmitting ? 'Submitting Message...' : 'Send Inquiry to Atlas Store'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
