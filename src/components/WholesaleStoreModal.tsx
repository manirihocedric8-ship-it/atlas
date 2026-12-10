import React, { useState } from 'react';
import { X, Building2, CheckCircle2, ShieldCheck, MapPin, Phone, Mail, Store, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

interface WholesaleStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WholesaleStoreModal: React.FC<WholesaleStoreModalProps> = ({ isOpen, onClose }) => {
  const { addWholesaleStore, currentUser, setIsAddProductModalOpen } = useApp();

  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [tinNumber, setTinNumber] = useState('');
  const [district, setDistrict] = useState('Nyarugenge');
  const [address, setAddress] = useState('');
  const [storeType, setStoreType] = useState<'importer' | 'distributor' | 'factory_rep' | 'retail_chain'>('distributor');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!storeName.trim()) {
      setErrorMsg('Store name is required');
      return;
    }
    if (!ownerName.trim()) {
      setErrorMsg('Owner / Manager name is required');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('Contact phone number is required (e.g. 0788123456)');
      return;
    }

    try {
      setIsSubmitting(true);
      const success = await addWholesaleStore({
        store_name: storeName.trim(),
        owner_name: ownerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        tin_number: tinNumber.trim() || undefined,
        district,
        address: address.trim() || `${district}, Kigali`,
        store_type: storeType,
        description: description.trim()
      });

      if (success) {
        setIsSuccess(true);
      } else {
        setErrorMsg('Failed to register wholesale store. Please check the information.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-orange-950 p-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-400 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold">Register Wholesale Store</h2>
              <p className="text-xs text-slate-300">Join the Atlas Store Ltd wholesale and distributor network</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSuccess ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Wholesale Store Registered!</h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                <strong>{storeName}</strong> has been registered on the Atlas Store platform. You are now authorized to supply inventory and list wholesale products directly.
              </p>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => {
                  setIsSuccess(false);
                  onClose();
                  setIsAddProductModalOpen(true);
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add Products to Your Store Now</span>
              </button>
              <button
                onClick={() => {
                  setIsSuccess(false);
                  onClose();
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Wholesale Store / Business Name <span className="text-orange-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g. Kigali Gas & Appliance Depot Ltd"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Owner / Representative Name <span className="text-orange-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Mwizerwa Lambert"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Phone (MTN/Airtel) <span className="text-orange-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0784712373"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="wholesale@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  RRA TIN Number
                </label>
                <input
                  type="text"
                  value={tinNumber}
                  onChange={(e) => setTinNumber(e.target.value)}
                  placeholder="109876543"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  District in Rwanda <span className="text-orange-600">*</span>
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                >
                  <option value="Nyarugenge">Nyarugenge (Kigali CBD / Cartier Mateus)</option>
                  <option value="Gasabo">Gasabo (Kimironko / Gisozi)</option>
                  <option value="Kicukiro">Kicukiro (Gikondo Industrial)</option>
                  <option value="Musanze">Musanze</option>
                  <option value="Rubavu">Rubavu</option>
                  <option value="Huye">Huye</option>
                  <option value="Rwamagana">Rwamagana</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Wholesale Operation Type
                </label>
                <select
                  value={storeType}
                  onChange={(e) => setStoreType(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                >
                  <option value="distributor">Wholesale Distributor</option>
                  <option value="importer">Direct Container Importer</option>
                  <option value="factory_rep">Manufacturer / Factory Rep</option>
                  <option value="retail_chain">Regional Retail Chain</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Warehouse / Store Physical Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Cartier Mateus, Legacy Mateus Building F1 Room 04"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Store Specialization & Products Offered
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe equipment lines offered (e.g. Gas cylinders, commercial scales, blenders, espresso machines...)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2.5 text-[11px] text-slate-600">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                Wholesale stores receive authorized partner status, can add their products to the Atlas Store catalog, and receive wholesale orders directly.
              </span>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Store className="w-4 h-4" />
                <span>{isSubmitting ? 'Registering...' : 'Register Wholesale Store'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
