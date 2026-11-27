import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Plus,
  CheckCircle,
  Clock,
  Utensils,
  AlertTriangle,
  ShieldCheck,
  QrCode,
  Tag,
  RefreshCw,
  Ban
} from 'lucide-react';
import { listingsApi } from '../../api/listingsApi';
import { reservationsApi } from '../../api/reservationsApi';
import ListingModal from '../../components/ListingModal';

const ProviderDashboard = () => {
  const { user, profile, token } = useAuth();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Handover scanner state
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState(null);

  // Load listings on mount
  const fetchListings = async () => {
    try {
      setLoading(true);
      const data = await listingsApi.getMyListings(token);
      setListings(data);
    } catch (err) {
      console.error('Failed to load listings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchListings();
    }
  }, [token]);

  const handleCreated = (newListing) => {
    setListings([newListing, ...listings]);
    setFeedback({
      type: 'success',
      message: `Listing "${newListing.title}" published successfully!`
    });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleWithdraw = async (id, title) => {
    if (!window.confirm(`Are you sure you want to withdraw "${title}"? This listing will be cancelled.`)) {
      return;
    }

    try {
      await listingsApi.withdraw(id, token);
      setListings(
        listings.map((item) =>
          item.id === id ? { ...item, status: 'CANCELLED' } : item
        )
      );
      setFeedback({
        type: 'info',
        message: `Listing "${title}" withdrawn and marked CANCELLED.`
      });
      setTimeout(() => setFeedback(null), 5000);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to withdraw listing'
      });
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    if (!pickupCodeInput || pickupCodeInput.trim().length !== 6) {
      setVerificationFeedback({ success: false, message: 'Please enter a valid 6-digit code' });
      return;
    }

    try {
      setVerifying(true);
      const res = await reservationsApi.confirmPickup({ pickupCode: pickupCodeInput }, token);
      const meals = res.impact?.meals_rescued || res.reservation?.quantity || 1;
      const co2 = res.impact?.co2_diverted_kg || (meals * 2.5);
      setVerificationFeedback({
        success: true,
        message: `Handover verified! ${meals} meals handed over. Impact Record written: ~${co2} kg CO2 avoided.`
      });
      setPickupCodeInput('');
      fetchListings();
    } catch (err) {
      setVerificationFeedback({
        success: false,
        message: err.message || 'Pickup code verification failed'
      });
    } finally {
      setVerifying(false);
    }
  };

  // Helper for status badge color
  const getStatusBadge = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            AVAILABLE
          </span>
        );
      case 'RESERVED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
            RESERVED
          </span>
        );
      case 'PICKED_UP':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
            PICKED_UP
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
            COMPLETED
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
            EXPIRED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
            CANCELLED
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
            {status}
          </span>
        );
    }
  };

  // Time remaining format
  const formatTimeRemaining = (expiresAt) => {
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (diff <= 0) return 'Expired';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}h ${minutes}m left`;
    return `${minutes}m left (Urgent!)`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Provider Header Banner */}
      <div className="bg-gradient-to-r from-amber-600 to-orange-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-amber-700/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-md mb-2">
            <Utensils className="w-3.5 h-3.5" /> Food Provider Management
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{profile?.organization_name || 'Green Bites Restaurant'}</h1>
          <p className="mt-1 text-amber-100 text-sm">
            FSSAI License: {profile?.fssai_or_license_number || 'FSSAI-112233445566'} • {profile?.approximate_area || 'Indiranagar, Bengaluru'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white text-emerald-800 shadow-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Admin Verified
          </span>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-amber-900 text-xs font-bold hover:bg-amber-50 shadow-sm transition transform hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4" /> + New Surplus Listing
          </button>
        </div>
      </div>

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : feedback.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-blue-50 text-blue-800 border-blue-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="font-bold underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* Handover Code Verification Terminal */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Food Handover Verification Scanner</h2>
            <p className="text-xs text-slate-500">
              When a consumer or NGO arrives, enter their 6-digit pickup code to confirm transfer and log the Impact Record.
            </p>
          </div>
        </div>

        <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={6}
            value={pickupCodeInput}
            onChange={(e) => setPickupCodeInput(e.target.value.trim())}
            placeholder="Enter 6-digit code (e.g. 849201)"
            className="flex-grow max-w-sm px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-sm"
          >
            Confirm Food Handover
          </button>
        </form>

        {verificationFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              verificationFeedback.success
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {verificationFeedback.success ? (
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600" />
            )}
            <span>{verificationFeedback.message}</span>
          </div>
        )}
      </div>

      {/* My Listings Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Surplus Food Listings</h2>
            <p className="text-xs text-slate-500">
              Rule 1: Edits and withdrawals are only permitted while status is AVAILABLE.
            </p>
          </div>
          <button
            onClick={fetchListings}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            Loading listings...
          </div>
        ) : listings.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">
            <Utensils className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-800">No surplus food listings posted yet</p>
            <p className="text-xs text-slate-400 mt-1">Click "+ New Surplus Listing" to rescue today's excess food.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Listing Title</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Available / Total</th>
                  <th className="px-6 py-3.5">Price / Mode</th>
                  <th className="px-6 py-3.5">Use-by Deadline</th>
                  <th className="px-6 py-3.5">State Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listings.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.title}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-xs border border-amber-200">
                            🍲
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-slate-900 leading-tight">{item.title}</p>
                          <p className="text-[11px] text-slate-400 truncate max-w-xs">{item.approximate_area}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="text-xs font-semibold text-slate-700">{item.food_type}</span>
                      <span className="block text-[10px] text-slate-400">{item.dietary_type}</span>
                    </td>

                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {item.available_quantity} / {item.quantity} {item.unit}
                    </td>

                    <td className="px-6 py-4">
                      {item.pricing_mode === 'DISCOUNTED' ? (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-700 text-xs">
                          <Tag className="w-3 h-3" /> ₹{item.price}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 text-xs">
                          Free
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold text-slate-700">{formatTimeRemaining(item.expires_at)}</span>
                      </div>
                    </td>

                    <td className="px-6 py-4">{getStatusBadge(item.status)}</td>

                    <td className="px-6 py-4 text-right">
                      {item.status === 'AVAILABLE' ? (
                        <button
                          onClick={() => handleWithdraw(item.id, item.title)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 transition border border-red-200"
                        >
                          <Ban className="w-3 h-3" /> Withdraw
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Locked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Listing Modal */}
      <ListingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={handleCreated}
        token={token}
        defaultLocation={{
          address: profile?.address_text || 'Kitchen Gate 2, 124 100 Feet Road, Indiranagar',
          area: profile?.approximate_area || 'Indiranagar, Bengaluru',
          latitude: profile?.latitude || 12.9784,
          longitude: profile?.longitude || 77.6412
        }}
      />
    </div>
  );
};

export default ProviderDashboard;
