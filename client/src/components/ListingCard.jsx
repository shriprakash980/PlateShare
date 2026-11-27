import React, { useState, useEffect } from 'react';
import { Clock, MapPin, Utensils, Tag, Flame, ShieldCheck, ArrowRight } from 'lucide-react';

const ListingCard = ({ listing, onSelect, isSelected, onReserve }) => {
  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
    totalSeconds: 0
  });

  useEffect(() => {
    const calculateTime = () => {
      const diff = new Date(listing.expires_at).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isExpired: true, totalSeconds: 0 });
        return;
      }
      const totalSeconds = Math.floor(diff / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setTimeLeft({ hours, minutes, seconds, isExpired: false, totalSeconds });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [listing.expires_at]);

  // Determine urgency tier
  const isUrgent = timeLeft.totalSeconds > 0 && timeLeft.totalSeconds < 2 * 3600; // < 2h
  const isModerate = timeLeft.totalSeconds >= 2 * 3600 && timeLeft.totalSeconds < 6 * 3600; // 2-6h

  const getUrgencyBadge = () => {
    if (timeLeft.isExpired) {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
          Expired
        </span>
      );
    }
    if (isUrgent) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-red-100 text-red-800 border border-red-200 animate-pulse">
          <Flame className="w-3.5 h-3.5 text-red-600" />
          Urgent: {timeLeft.hours}h {timeLeft.minutes}m {timeLeft.seconds}s
        </span>
      );
    }
    if (isModerate) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          {timeLeft.hours}h {timeLeft.minutes}m {timeLeft.seconds}s left
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <Clock className="w-3.5 h-3.5 text-emerald-600" />
        {timeLeft.hours}h {timeLeft.minutes}m left
      </span>
    );
  };

  return (
    <div
      onClick={() => onSelect && onSelect(listing)}
      className={`bg-white rounded-3xl p-5 sm:p-6 border transition cursor-pointer relative overflow-hidden flex flex-col justify-between ${
        isSelected
          ? 'border-brand-500 ring-2 ring-brand-500/30 shadow-lg'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <div>
        {/* Top Badges: Countdown + Distance */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          {getUrgencyBadge()}

          <div className="flex items-center gap-2">
            {listing.distance_km !== undefined && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                <MapPin className="w-3 h-3 text-slate-500" />
                {listing.distance_km} km away
              </span>
            )}
            {listing.priority_score && (
              <span
                title="Priority score = f(urgency, quantity)"
                className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200"
              >
                ★ {listing.priority_score}
              </span>
            )}
          </div>
        </div>

        {/* Title & Provider */}
        <div className="space-y-1 mb-3">
          <h3 className="text-lg font-bold text-slate-900 leading-snug group-hover:text-brand-700 transition">
            {listing.title}
          </h3>
          <p className="text-xs font-semibold text-slate-500">
            {listing.provider_name || 'Green Bites Restaurant'} •{' '}
            <span className="text-slate-700">{listing.food_type}</span>
          </p>
        </div>

        {/* Description */}
        {listing.description && (
          <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
            {listing.description}
          </p>
        )}

        {/* Dietary & Location Badges */}
        <div className="space-y-1.5 text-xs text-slate-600 mb-4">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              {listing.dietary_type}
            </span>
            <span className="text-slate-400">•</span>
            <span className="truncate max-w-[200px] text-slate-500 font-medium">
              {listing.approximate_area}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: Quantity, Price, and Action Button */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1 text-xs font-bold text-slate-900">
            <Utensils className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {listing.available_quantity || listing.quantity} {listing.unit}
            </span>
          </div>
          <div className="mt-0.5">
            {listing.pricing_mode === 'DISCOUNTED' ? (
              <span className="text-xs font-extrabold text-amber-700">₹{listing.price}</span>
            ) : (
              <span className="text-xs font-bold text-emerald-600">Free Rescue</span>
            )}
          </div>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onReserve ? onReserve(listing) : alert(`Reserve: ${listing.title}`);
          }}
          disabled={timeLeft.isExpired}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-sm shadow-brand-500/20 disabled:opacity-50 transition"
        >
          <span>Reserve</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default ListingCard;
