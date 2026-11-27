import React, { useState } from 'react';
import { X, Upload, Utensils, AlertCircle, Clock, MapPin, Tag, Sparkles } from 'lucide-react';
import { listingsApi } from '../api/listingsApi';

const ListingModal = ({ isOpen, onClose, onCreated, token, defaultLocation }) => {
  // Compute default future expiration datetime (3 hours from now) formatted for datetime-local
  const getDefaultExpiresAt = () => {
    const d = new Date(Date.now() + 3 * 3600 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const getMinExpiresAt = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [foodType, setFoodType] = useState('Cooked Meals');
  const [dietaryType, setDietaryType] = useState('VEGETARIAN');
  const [quantity, setQuantity] = useState(10);
  const [unit, setUnit] = useState('portions');
  const [pricingMode, setPricingMode] = useState('FREE');
  const [price, setPrice] = useState(0);
  const [expiresAt, setExpiresAt] = useState(getDefaultExpiresAt());
  const [exactAddress, setExactAddress] = useState(
    defaultLocation?.address || 'Kitchen Gate 2, 124 100 Feet Road, Indiranagar'
  );
  const [approximateArea, setApproximateArea] = useState(
    defaultLocation?.area || 'Indiranagar, Bengaluru'
  );
  const [latitude, setLatitude] = useState(defaultLocation?.latitude || 12.9784);
  const [longitude, setLongitude] = useState(defaultLocation?.longitude || 77.6412);
  const [perishableInstructions, setPerishableInstructions] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError('Only JPEG, PNG, or WebP images are allowed.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file size must be less than 5MB.');
        return;
      }
      setPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Rule 1: Expiry in future
    if (new Date(expiresAt).getTime() <= Date.now()) {
      setError('Use-by time must be in the future.');
      return;
    }

    // Rule 2: Discounted price must be > 0
    if (pricingMode === 'DISCOUNTED' && Number(price) <= 0) {
      setError('A discounted surplus listing requires a price greater than 0.');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('foodType', foodType);
      formData.append('dietaryType', dietaryType);
      formData.append('quantity', String(quantity));
      formData.append('unit', unit);
      formData.append('pricingMode', pricingMode);
      formData.append('price', String(pricingMode === 'DISCOUNTED' ? price : 0));
      formData.append('expiresAt', new Date(expiresAt).toISOString());
      formData.append('exactAddress', exactAddress);
      formData.append('approximateArea', approximateArea);
      formData.append('latitude', String(latitude));
      formData.append('longitude', String(longitude));
      if (perishableInstructions) {
        formData.append('perishableInstructions', perishableInstructions);
      }
      if (photo) {
        formData.append('photo', photo);
      }

      const created = await listingsApi.create(formData, token);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to publish food listing');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative my-8 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-start pb-4 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold mb-2">
              <Utensils className="w-3.5 h-3.5 text-amber-600" />
              Surplus Food Recovery Form
            </div>
            <h2 className="text-2xl font-bold text-slate-900">List Surplus Food</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Specify quantity, pickup window, and handling instructions for nearby consumers and NGOs.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Title & Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Food Title / Description *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Buffet Surplus - Paneer Butter Masala & Rotis"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Details & Packaging Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Freshly prepared for evening dinner, packed in sanitary food containers..."
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Food Type & Dietary Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Food Category *</label>
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              >
                <option value="Cooked Meals">Cooked Meals</option>
                <option value="Bakery & Desserts">Bakery & Desserts</option>
                <option value="Raw Groceries">Raw Groceries / Produce</option>
                <option value="Packaged Foods">Packaged Foods</option>
                <option value="Beverages">Beverages</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Dietary Category *</label>
              <select
                value={dietaryType}
                onChange={(e) => setDietaryType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              >
                <option value="VEGETARIAN">Vegetarian</option>
                <option value="VEGAN">Vegan</option>
                <option value="NON_VEGETARIAN">Non-Vegetarian</option>
                <option value="HALAL">Halal</option>
                <option value="KOSHER">Kosher</option>
                <option value="ANY">Any / Unspecified</option>
              </select>
            </div>
          </div>

          {/* Quantity & Units */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Quantity Available *</label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Unit of Measurement *</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              >
                <option value="portions">Portions / Servings</option>
                <option value="kg">Kilograms (kg)</option>
                <option value="boxes">Boxes</option>
                <option value="packets">Packets</option>
              </select>
            </div>
          </div>

          {/* Pricing Mode Toggle: Free vs Discounted */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">Pricing Mode</p>
                <p className="text-xs text-slate-500">Provide for free or at a subsidized surplus rate</p>
              </div>
              <div className="grid grid-cols-2 gap-1 bg-slate-200/80 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setPricingMode('FREE');
                    setPrice(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    pricingMode === 'FREE' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Free (100% Rescue)
                </button>
                <button
                  type="button"
                  onClick={() => setPricingMode('DISCOUNTED')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    pricingMode === 'DISCOUNTED' ? 'bg-white text-amber-800 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Discounted Price
                </button>
              </div>
            </div>

            {pricingMode === 'DISCOUNTED' && (
              <div className="pt-2 border-t border-slate-200 flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                  Discounted Price (₹ per unit) *:
                </label>
                <div className="relative max-w-xs flex-grow">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 text-sm">₹</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={price}
                    onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                    placeholder="49"
                    className="w-full pl-7 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Use-By Timestamp */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Use-By Expiration Deadline *
            </label>
            <div className="relative">
              <input
                type="datetime-local"
                min={getMinExpiresAt()}
                required
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              PlateShare auto-expires listings and releases unclaimed holds past this timestamp.
            </p>
          </div>

          {/* Pickup Address & Coordinates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Exact Handover Address *
              </label>
              <input
                type="text"
                required
                value={exactAddress}
                onChange={(e) => setExactAddress(e.target.value)}
                placeholder="Kitchen Backdoor, 124 100 Feet Road"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-slate-400">Hidden until reserved (Rule 4)</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Approximate Area (Public) *
              </label>
              <input
                type="text"
                required
                value={approximateArea}
                onChange={(e) => setApproximateArea(e.target.value)}
                placeholder="Indiranagar, Bengaluru"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-slate-400">Shown publicly on map & feed</span>
            </div>
          </div>

          {/* Handling & Food Safety Instructions */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Perishable Handling Instructions
            </label>
            <input
              type="text"
              value={perishableInstructions}
              onChange={(e) => setPerishableInstructions(e.target.value)}
              placeholder="e.g. Keep hot in thermal bag; reheat above 75°C before serving."
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Photo Upload with Preview */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Food Item Photo (Optional)
            </label>
            <div className="flex items-center gap-4">
              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition">
                <Upload className="w-4 h-4 text-slate-500" />
                <span>Upload Photo (JPEG, PNG, WebP)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {photoPreview && (
                <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200">
                  <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(null);
                      setPhotoPreview(null);
                    }}
                    className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Submit & Cancel Buttons */}
          <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md shadow-amber-600/20 disabled:opacity-50 transition flex items-center gap-2"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Publish Surplus Food</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ListingModal;
