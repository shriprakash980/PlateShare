import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  MapPin,
  Clock,
  Utensils,
  Sparkles,
  Ticket,
  SlidersHorizontal,
  Compass,
  Map as MapIcon,
  List as ListIcon,
  RefreshCw,
  AlertCircle,
  Star,
  LocateFixed
} from 'lucide-react';
import { listingsApi } from '../../api/listingsApi';
import { reservationsApi } from '../../api/reservationsApi';
import ListingCard from '../../components/ListingCard';
import RescueMap from '../../components/RescueMap';
import ReservationModal from '../../components/ReservationModal';
import FeedbackModal from '../../components/FeedbackModal';

const ConsumerDashboard = () => {
  const { user, token } = useAuth();
  const [selectedPickupCode, setSelectedPickupCode] = useState(null);
  const [reservingListing, setReservingListing] = useState(null);
  const [feedbackReservation, setFeedbackReservation] = useState(null);
  const [myReservations, setMyReservations] = useState([]);

  // Discovery search parameters
  const DEFAULT_LOCATION = { lat: 12.9716, lng: 77.5946 }; // Default Bangalore center
  const [userLocation, setUserLocation] = useState(DEFAULT_LOCATION);
  const [locationStatus, setLocationStatus] = useState('detecting'); // 'detecting' | 'gps' | 'manual' | 'fallback'
  const [locationMessage, setLocationMessage] = useState('');
  const [radiusKm, setRadiusKm] = useState(15);
  const [dietaryType, setDietaryType] = useState('ANY');
  const [pricingMode, setPricingMode] = useState('ALL');
  const [foodType, setFoodType] = useState('ALL');

  // UI state
  const [viewMode, setViewMode] = useState('SPLIT'); // 'SPLIT' | 'MAP' | 'LIST'
  const [listings, setListings] = useState([]);
  const [selectedListing, setSelectedListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fetch nearby listings
  const fetchNearby = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await listingsApi.searchNearby({
        lat: userLocation.lat,
        lng: userLocation.lng,
        radius: radiusKm,
        dietaryType,
        pricingMode,
        foodType
      });
      setListings(data.listings || []);
    } catch (err) {
      console.error('Failed to load nearby listings:', err);
      setError('Could not load nearby listings. Please verify your connection.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch my active reservations
  const fetchMyReservations = async () => {
    if (!token) return;
    try {
      const res = await reservationsApi.getMy(token);
      setMyReservations(res || []);
    } catch (err) {
      console.error('Failed to load reservations:', err);
    }
  };

  useEffect(() => {
    fetchNearby();
  }, [userLocation.lat, userLocation.lng, radiusKm, dietaryType, pricingMode, foodType]);

  useEffect(() => {
    fetchMyReservations();
  }, [token]);

  // Detect browser geolocation on demand or on mount
  const detectCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('fallback');
      setLocationMessage('Geolocation is not supported by this browser. Using default center.');
      return;
    }

    setLocationStatus('detecting');
    setLocationMessage('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSelectedListing(null);
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
        setLocationStatus('gps');
        setLocationMessage('');
      },
      (err) => {
        console.warn('Geolocation access declined or unavailable. Using default centroid.', err);
        setLocationStatus('fallback');
        if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
          setLocationMessage('Mobile browsers require HTTPS for GPS. Click anywhere on the map to set your location.');
        } else {
          setLocationMessage('Location access denied or timed out. Using default center (or click the map).');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    detectCurrentLocation();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Welcome & Role Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-emerald-700/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-md mb-2">
            <Compass className="w-3.5 h-3.5" /> Geospatial Rescue Engine (PostGIS)
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Welcome back, {user?.fullName}!</h1>
          <p className="mt-1 text-emerald-100 text-sm max-w-xl">
            Surplus food ranked by Priority Score = f(urgency, volume). Exact address is revealed upon confirmation.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 text-center border border-white/10">
            <p className="text-2xl font-bold">{listings.length}</p>
            <p className="text-xs text-emerald-100 uppercase">Rescues Within {radiusKm} km</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 text-center border border-white/10">
            <p className="text-2xl font-bold">{myReservations.filter((r) => r.status === 'ACTIVE').length}</p>
            <p className="text-xs text-emerald-100 uppercase">Ready for Pickup</p>
          </div>
        </div>
      </div>

      {/* Active Reservation Notification Banner */}
      {(() => {
        const activeList = myReservations.filter((r) => r.status === 'ACTIVE');
        const latest = activeList[0];
        if (!latest) return null;
        return (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900">
                  Active Reservation: {latest.quantity}x {latest.listing_title}
                </h4>
                <p className="text-xs text-amber-700 mt-0.5">
                  {latest.listing_exact_address ? (
                    <span className="font-semibold text-slate-800">
                      Exact Pickup Location: {latest.listing_exact_address}
                    </span>
                  ) : (
                    <span>Pickup held at {latest.provider_name} ({latest.listing_approximate_area}). Present 6-digit code at pickup counter.</span>
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSelectedPickupCode(latest.pickup_code)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition"
            >
              View Pickup Code
            </button>
          </div>
        );
      })()}

      {/* Completed Pickup Feedback Prompt (Phase 5) */}
      {(() => {
        const completedList = myReservations.filter((r) => r.status === 'COMPLETED');
        const latestCompleted = completedList[0];
        if (!latestCompleted) return null;
        return (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                <Star className="w-5 h-5 fill-emerald-600 text-emerald-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-emerald-900">
                  Pickup Completed: {latestCompleted.quantity}x {latestCompleted.listing_title}
                </h4>
                <p className="text-xs text-emerald-700 mt-0.5">
                  How was your surplus meal? Rate the quality, leave comments, or report any issues.
                </p>
              </div>
            </div>
            <button
              onClick={() => setFeedbackReservation(latestCompleted)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
            >
              <Star className="w-3.5 h-3.5 fill-white text-white" />
              <span>Leave Feedback</span>
            </button>
          </div>
        );
      })()}

      {/* Interactive Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Discovery Filters
            </span>
          </div>

          {/* View Mode Toggle: Split / Map / List */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setViewMode('SPLIT')}
              className={`px-3 py-1.5 rounded-lg transition ${
                viewMode === 'SPLIT' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600'
              }`}
            >
              Split View
            </button>
            <button
              onClick={() => setViewMode('MAP')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
                viewMode === 'MAP' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map Only
            </button>
            <button
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
                viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" /> List Only
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          {/* Radius Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Radius:</span>
            {[5, 10, 15, 25, 50].map((r) => (
              <button
                key={r}
                onClick={() => setRadiusKm(r)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                  radiusKm === r
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {r} km
              </button>
            ))}
          </div>

          <span className="text-slate-300">|</span>

          {/* Dietary Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Dietary:</span>
            {['ANY', 'VEGETARIAN', 'VEGAN', 'NON_VEGETARIAN'].map((d) => (
              <button
                key={d}
                onClick={() => setDietaryType(d)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                  dietaryType === d
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {d === 'ANY' ? 'All Diets' : d === 'NON_VEGETARIAN' ? 'Non-Veg' : d}
              </button>
            ))}
          </div>

          <span className="text-slate-300">|</span>

          {/* Pricing Mode Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Pricing:</span>
            {['ALL', 'FREE', 'DISCOUNTED'].map((p) => (
              <button
                key={p}
                onClick={() => setPricingMode(p)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                  pricingMode === p
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p === 'ALL' ? 'All Types' : p === 'FREE' ? 'Free Only' : 'Discounted'}
              </button>
            ))}
          </div>

          <button
            onClick={detectCurrentLocation}
            disabled={locationStatus === 'detecting'}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold hover:bg-emerald-100 transition disabled:opacity-60"
            title="Detect your current GPS location"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locationStatus === 'detecting' ? 'animate-pulse' : ''}`} />
            <span>
              {locationStatus === 'detecting'
                ? 'Locating...'
                : locationStatus === 'gps'
                ? 'GPS Active'
                : 'Use My Location'}
            </span>
          </button>

          <button
            onClick={fetchNearby}
            disabled={loading}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Location Status Info Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-brand-600 flex-shrink-0" />
            <span>
              Searching near{' '}
              <strong className="text-slate-700">
                {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
              </strong>
              {locationStatus === 'gps' && ' (Current GPS)'}
              {locationStatus === 'manual' && ' (Custom Map Pin)'}
              {locationStatus === 'fallback' && ' (Default: Bengaluru)'}
            </span>
          </div>
          {locationMessage && (
            <span className="text-amber-700 font-medium">{locationMessage}</span>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Discovery Section (Responsive Split View / Map / List) */}
      <div className="min-h-[500px]">
        {loading ? (
          <div className="py-24 text-center">
            <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-sm font-semibold text-slate-700">Scanning city for surplus food listings...</p>
            <p className="text-xs text-slate-400 mt-1">Executing PostGIS ST_DWithin and ranking by urgency</p>
          </div>
        ) : listings.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm max-w-lg mx-auto">
            <Utensils className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900">No surplus food available within {radiusKm} km</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Try increasing your discovery radius or clearing dietary filters to view more items.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => {
                  setRadiusKm(50);
                  setDietaryType('ANY');
                  setPricingMode('ALL');
                }}
                className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 transition"
              >
                Expand to 50 km Radius
              </button>
              <button
                onClick={() => {
                  setSelectedListing(null);
                  setUserLocation(DEFAULT_LOCATION);
                  setLocationStatus('fallback');
                  setLocationMessage('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100 transition"
              >
                Use Demo Area (Bengaluru)
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`grid gap-6 ${
              viewMode === 'SPLIT'
                ? 'grid-cols-1 lg:grid-cols-12'
                : viewMode === 'MAP'
                ? 'grid-cols-1'
                : 'grid-cols-1'
            }`}
          >
            {/* Map Column (Visible in SPLIT and MAP view) */}
            {(viewMode === 'SPLIT' || viewMode === 'MAP') && (
              <div
                className={`${
                  viewMode === 'SPLIT' ? 'lg:col-span-6 xl:col-span-7' : 'w-full'
                } h-[420px] lg:h-[650px] sticky top-20`}
              >
                <RescueMap
                  userLocation={userLocation}
                  radiusKm={radiusKm}
                  listings={listings}
                  selectedListing={selectedListing}
                  onSelectListing={(item) => setSelectedListing(item)}
                  onReserve={(item) => setReservingListing(item)}
                  onLocationSelect={(coords) => {
                    setSelectedListing(null);
                    setUserLocation(coords);
                    setLocationStatus('manual');
                    setLocationMessage('');
                  }}
                />
              </div>
            )}

            {/* Listings Stream Column (Visible in SPLIT and LIST view) */}
            {(viewMode === 'SPLIT' || viewMode === 'LIST') && (
              <div
                className={`${
                  viewMode === 'SPLIT' ? 'lg:col-span-6 xl:col-span-5' : 'w-full'
                } space-y-4`}
              >
                <div className="flex justify-between items-center px-1">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {listings.length} Rescues Ranked by Priority
                  </p>
                  <span className="text-[11px] text-slate-400">
                    Rule 4: Exact address protected
                  </span>
                </div>

                <div
                  className={`grid gap-4 ${
                    viewMode === 'LIST'
                      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                      : 'grid-cols-1'
                  }`}
                >
                  {listings.map((item) => (
                    <ListingCard
                      key={item.id}
                      listing={item}
                      isSelected={selectedListing?.id === item.id}
                      onSelect={(listing) => setSelectedListing(listing)}
                      onReserve={(listing) => setReservingListing(listing)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reservation Modal (Phase 4) */}
      {reservingListing && (
        <ReservationModal
          listing={reservingListing}
          onClose={() => setReservingListing(null)}
          onSuccess={() => {
            fetchNearby();
            fetchMyReservations();
          }}
        />
      )}

      {/* Feedback & Review Modal (Phase 5) */}
      {feedbackReservation && (
        <FeedbackModal
          reservation={feedbackReservation}
          onClose={() => setFeedbackReservation(null)}
          onSuccess={() => {
            fetchMyReservations();
          }}
        />
      )}

      {/* Pickup Code Modal (Preserved from Phase 1) */}
      {selectedPickupCode && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
              <Ticket className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Your Handover Code</h3>
            <p className="text-xs text-slate-500">
              Present this code to the restaurant staff to verify and claim your food rescue.
            </p>
            <div className="py-4 px-6 bg-slate-100 rounded-2xl">
              <span className="text-3xl font-mono font-extrabold tracking-widest text-slate-900">
                {selectedPickupCode}
              </span>
            </div>
            <button
              onClick={() => setSelectedPickupCode(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ConsumerDashboard;
