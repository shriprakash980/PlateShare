import React, { useState } from 'react';
import {
  X,
  Utensils,
  MapPin,
  Clock,
  Ticket,
  Leaf,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Copy,
  Check
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { reservationsApi } from '../api/reservationsApi';

const ReservationModal = ({ listing, onClose, onSuccess }) => {
  const { token, user } = useAuth();
  const maxAvailable = listing?.available_quantity ?? listing?.quantity ?? 1;

  // Form state
  const isNgo = user?.role === 'NGO';
  const initialQty = isNgo ? Math.min(maxAvailable, 10) : 1;
  const [quantity, setQuantity] = useState(initialQty);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Result state
  const [reservationResult, setReservationResult] = useState(null);
  const [copied, setCopied] = useState(false);

  // Environmental impact estimate
  const mealsRescued = quantity;
  const co2AvoidedKg = Math.round(quantity * 2.5 * 10) / 10;
  const totalPrice = listing?.pricing_mode === 'DISCOUNTED' ? quantity * (listing.price || 0) : 0;

  const handleReserve = async (e) => {
    e.preventDefault();
    if (quantity < 1 || quantity > maxAvailable) {
      setError(`Quantity must be between 1 and ${maxAvailable}`);
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const data = await reservationsApi.create(
        {
          listingId: listing.id,
          quantity
        },
        token
      );
      setReservationResult(data);
      if (onSuccess) onSuccess(data);
    } catch (err) {
      setError(err.message || 'Failed to place reservation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = () => {
    if (reservationResult?.pickup_code) {
      navigator.clipboard.writeText(reservationResult.pickup_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 transition-all my-8">
        {/* Modal Header */}
        <div className="p-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-brand-100 text-brand-700 rounded-xl">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {reservationResult ? 'Rescue Hold Confirmed!' : 'Reserve Surplus Food'}
              </h3>
              <p className="text-xs text-slate-500">
                {reservationResult
                  ? 'Present your 6-digit code at the pickup location'
                  : 'Concurrency-safe allocation with DB row-locking'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          {!reservationResult ? (
            /* STEP 1: QUANTITY SELECTION & IMPACT PREVIEW */
            <form onSubmit={handleReserve} className="space-y-6">
              {/* Food Summary Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <h4 className="font-bold text-slate-900 text-sm">{listing?.title}</h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    {listing?.dietary_type}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {listing?.approximate_area}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-semibold text-slate-700">
                    <Utensils className="w-3.5 h-3.5 text-slate-400" />
                    {maxAvailable} {listing?.unit} available
                  </span>
                </div>
              </div>

              {/* Quantity Stepper */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Select Portions to Rescue
                </label>
                <div className="flex items-center justify-between gap-4 p-3 bg-slate-100 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-10 h-10 rounded-xl bg-white text-slate-800 font-extrabold text-lg flex items-center justify-center hover:bg-slate-200 disabled:opacity-40 transition shadow-sm"
                  >
                    -
                  </button>
                  <div className="text-center">
                    <span className="text-2xl font-black text-slate-900">{quantity}</span>
                    <span className="text-xs text-slate-500 block font-semibold">{listing?.unit}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxAvailable, q + 1))}
                    disabled={quantity >= maxAvailable}
                    className="w-10 h-10 rounded-xl bg-white text-slate-800 font-extrabold text-lg flex items-center justify-center hover:bg-slate-200 disabled:opacity-40 transition shadow-sm"
                  >
                    +
                  </button>
                </div>

                {/* Quick select pills */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 font-medium">Quick select:</span>
                  {[1, 2, 4, 10, maxAvailable]
                    .filter((n, idx, arr) => n <= maxAvailable && arr.indexOf(n) === idx)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuantity(n)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                          quantity === n
                            ? 'bg-brand-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {n === maxAvailable ? `All (${n})` : n}
                      </button>
                    ))}
                </div>
              </div>

              {/* Environmental Impact & Cost Summary */}
              <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700">
                    <Leaf className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-emerald-800">CO₂ Avoided</p>
                    <p className="text-base font-extrabold text-emerald-950">~{co2AvoidedKg} kg</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 border-l border-emerald-200/60 pl-3">
                  <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700">
                    <Ticket className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-emerald-800">Total Price</p>
                    <p className="text-base font-extrabold text-emerald-950">
                      {totalPrice > 0 ? `₹${totalPrice}` : 'Free Rescue'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-xs font-bold text-white shadow-lg shadow-brand-500/20 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
                >
                  {submitting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>Confirm Reservation</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* STEP 2: CONFIRMED RESERVATION, 6-DIGIT CODE & UNLOCKED EXACT ADDRESS */
            <div className="text-center space-y-6">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h4 className="text-lg font-extrabold text-slate-900">Your Food is Held for Pickup!</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Reserved {reservationResult.quantity} portions of "{reservationResult.listing_title}".
                  Held for 45 minutes until verified at counter.
                </p>
              </div>

              {/* 6-Digit Pickup Code */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                  Pickup Verification Code
                </span>
                <div className="flex items-center justify-center gap-2">
                  <div className="bg-brand-50 border-2 border-brand-500/30 rounded-2xl py-3 px-6 shadow-inner">
                    <span className="text-3xl sm:text-4xl font-mono font-black tracking-widest text-brand-700">
                      {reservationResult.pickup_code}
                    </span>
                  </div>
                  <button
                    onClick={handleCopyCode}
                    className="p-3 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                    title="Copy Code"
                  >
                    {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {/* Unlocked Exact Pickup Address (Rule 4) */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-left space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <MapPin className="w-4 h-4 text-amber-600" />
                  <span>Exact Pickup Location (Unlocked)</span>
                </div>
                <p className="text-xs font-bold text-slate-800 leading-snug">
                  {reservationResult.exact_address}
                </p>
                <p className="text-[11px] text-slate-500">
                  Area: {reservationResult.approximate_area}
                </p>
              </div>

              {/* Hold Notice */}
              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 font-medium">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                <span>No-show policy: Unclaimed meals release back to inventory after hold time.</span>
              </div>

              <button
                onClick={onClose}
                className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReservationModal;
