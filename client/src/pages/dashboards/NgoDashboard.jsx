import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  HeartHandshake,
  ShieldCheck,
  MapPin,
  Users,
  Clock,
  ArrowRight,
  Flame,
  Utensils,
  RefreshCw,
  LocateFixed
} from 'lucide-react';
import { listingsApi } from '../../api/listingsApi';
import ReservationModal from '../../components/ReservationModal';

const NgoDashboard = () => {
  const { user, profile } = useAuth();
  const [bulkListings, setBulkListings] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState({ lat: 12.9609, lng: 77.6387 });
  const [locating, setLocating] = useState(false);

  const fetchBulkListings = async (coords = userLocation) => {
    try {
      setLoading(true);
      const data = await listingsApi.searchNearby({
        lat: coords.lat,
        lng: coords.lng,
        radius: 25
      });
      // Filter for bulk eligible batches (>= 10 portions)
      const bulk = (data.listings || []).filter(
        (l) => (l.available_quantity || l.quantity) >= 10
      );
      setBulkListings(bulk);
    } catch (err) {
      console.error('Failed to load bulk rescue listings:', err);
    } finally {
      setLoading(false);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    detectLocation();
  }, []);

  useEffect(() => {
    fetchBulkListings(userLocation);
  }, [userLocation.lat, userLocation.lng]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-blue-700/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-md mb-2">
            <HeartHandshake className="w-3.5 h-3.5" /> NGO Food Rescue Portal
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{profile?.organization_name || 'Feeding Hope Foundation'}</h1>
          <p className="mt-1 text-blue-100 text-sm">
            Registration: {profile?.registration_number || 'NGO-DARPAN-KA/2021/00492'} • Domlur Center
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white text-blue-900 shadow-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Admin Verified for Bulk Rescue
          </span>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Rescue Capacity</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">150 Portions</p>
          <span className="text-xs text-slate-500 mt-1 block">Insulated transport ready</span>
        </div>
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Rescues Finalized</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">48 Operations</p>
          <span className="text-xs text-emerald-600 font-semibold mt-1 block">~3,420 Meals Distributed</span>
        </div>
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Estimated Carbon Avoided</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">1,820 kg CO₂</p>
          <span className="text-xs text-blue-600 font-semibold mt-1 block">Equivalent to 45 trees</span>
        </div>
      </div>

      {/* Bulk Rescue Opportunities */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Bulk Surplus Batches Available Near Domlur</h2>
            <p className="text-xs text-slate-500">Only verified NGOs can claim 10+ portions in a single bulk reservation.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={detectLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition disabled:opacity-60"
            >
              <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-pulse' : ''}`} />
              {locating ? 'Locating...' : 'Use My Location'}
            </button>
            <button
              onClick={() => fetchBulkListings()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-sm">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            Scanning city for bulk surplus batches...
          </div>
        ) : bulkListings.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            <Utensils className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-800">No bulk batches (&gt;10 portions) currently available</p>
            <p className="text-xs text-slate-400 mt-1">Check back as restaurants conclude their lunch or dinner buffet shifts.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {bulkListings.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-2xl border border-blue-200 bg-blue-50/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-blue-50 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                      Bulk Eligible ({item.available_quantity || item.quantity} {item.unit})
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                      {item.dietary_type}
                    </span>
                    {item.distance_km && (
                      <span className="text-xs text-slate-500 font-medium">
                        • {item.distance_km} km away
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600">
                    {item.provider_name || 'Green Bites Bistro'} • {item.approximate_area}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-700">
                    {item.pricing_mode === 'DISCOUNTED' ? `₹${item.price}/unit` : 'Free Rescue'}
                  </span>
                  <button
                    onClick={() => setSelectedBatch(item)}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
                  >
                    <span>Claim Batch</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bulk Batch Reservation Modal */}
      {selectedBatch && (
        <ReservationModal
          listing={selectedBatch}
          onClose={() => setSelectedBatch(null)}
          onSuccess={() => {
            fetchBulkListings();
          }}
        />
      )}
    </div>
  );
};

export default NgoDashboard;
