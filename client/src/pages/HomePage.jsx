import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Utensils, HeartHandshake, ShieldCheck, UserCheck, ArrowRight, Clock, MapPin, Sparkles } from 'lucide-react';

const HomePage = () => {
  const { isAuthenticated, user, getRoleDashboardRoute } = useAuth();

  return (
    <div className="flex-grow flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28 gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold mb-6 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            Empowering Zero-Waste Communities Through Food Rescue
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-tight">
            Connecting Surplus Meals to <span className="text-brand-600">Hungry Plates</span> in Real-Time
          </h1>

          <p className="mt-5 text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Restaurants, caterers, and venues list fresh surplus food. Nearby citizens and verified NGOs claim it before it expires using geospatial proximity and secure pickup verification.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            {isAuthenticated ? (
              <Link
                to={getRoleDashboardRoute(user?.role)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-600/30 transition transform hover:-translate-y-0.5"
              >
                Go to My Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-600/30 transition transform hover:-translate-y-0.5"
                >
                  Join PlateShare <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-sm transition"
                >
                  Sign In with Demo Account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 4 Roles Overview Grid */}
      <section className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">A Unified 4-Sided Food Rescue Ecosystem</h2>
            <p className="mt-3 text-slate-600">Built with role-based security, concurrency-safe transactions, and spatial intelligence.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Consumer Card */}
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 hover:border-emerald-300 hover:shadow-md transition">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Nearby Consumers</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Discover uncollected cooked meals on an interactive Leaflet map ranked by urgency score and distance.
              </p>
            </div>

            {/* Provider Card */}
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 hover:border-amber-300 hover:shadow-md transition">
              <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
                <Utensils className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Food Providers</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Restaurants, caterers, and bakeries list surplus portions with perishable use-by deadlines and confirm handover via 6-digit verification codes.
              </p>
            </div>

            {/* NGO Card */}
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 hover:border-blue-300 hover:shadow-md transition">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-4">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Verified NGOs</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Non-profits reserve bulk portions (100+ servings) for community kitchens and homeless shelters upon admin credential validation.
              </p>
            </div>

            {/* Admin Card */}
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 hover:border-purple-300 hover:shadow-md transition">
              <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-4">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Platform Admin</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Reviews FSSAI licenses and NGO registration certificates, moderates listings, and monitors the city-wide impact ledger.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
