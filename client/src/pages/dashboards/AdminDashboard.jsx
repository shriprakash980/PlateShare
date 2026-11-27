import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  ShieldCheck,
  Check,
  X,
  Building,
  AlertTriangle,
  Sparkles,
  MapPin,
  Utensils,
  Flag,
  Trash2,
  RefreshCw,
  Star,
  CheckCircle2,
  FileText
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';

const AdminDashboard = () => {
  const { user, token } = useAuth();

  // Active Tab: 'VERIFICATIONS' | 'LISTINGS' | 'ISSUES'
  const [activeTab, setActiveTab] = useState('VERIFICATIONS');

  // Data states
  const [pendingData, setPendingData] = useState({ providers: [], ngos: [], totalPending: 0 });
  const [listings, setListings] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionFeedback, setActionFeedback] = useState(null);

  // Listing filter
  const [listingStatusFilter, setListingStatusFilter] = useState('ALL');

  // Load data based on active tab
  const loadDashboardData = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const [verificationsRes, listingsRes, issuesRes] = await Promise.all([
        adminApi.getPendingVerifications(token).catch(() => ({ providers: [], ngos: [], totalPending: 0 })),
        adminApi.getAllListings(listingStatusFilter, token).catch(() => []),
        adminApi.getReportedIssues(token).catch(() => [])
      ]);
      setPendingData(verificationsRes);
      setListings(listingsRes);
      setIssues(issuesRes);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [token, listingStatusFilter]);

  // Handle Approve / Reject Organization
  const handleDecision = async (type, id, status, name) => {
    try {
      await adminApi.decideVerification(
        {
          type,
          id,
          status,
          notes: status === 'VERIFIED' ? 'Audit verified by admin compliance' : 'Rejected due to documentation mismatch'
        },
        token
      );
      setActionFeedback({
        type: status === 'VERIFIED' ? 'success' : 'info',
        message: `${status === 'VERIFIED' ? 'Approved' : 'Rejected'} ${type.toUpperCase()}: "${name}". Notification sent.`
      });
      loadDashboardData();
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (err) {
      setActionFeedback({ type: 'error', message: err.message || 'Failed to update verification' });
    }
  };

  // Handle Remove / Moderate Listing
  const handleRemoveListing = async (id, title) => {
    const reason = window.prompt(`Reason for removing "${title}"?`, 'Violates food safety compliance');
    if (!reason) return;

    try {
      await adminApi.removeListing(id, reason, token);
      setActionFeedback({
        type: 'info',
        message: `Listing "${title}" removed and marked CANCELLED.`
      });
      loadDashboardData();
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (err) {
      setActionFeedback({ type: 'error', message: err.message || 'Failed to remove listing' });
    }
  };

  // Handle Resolve Issue
  const handleResolveIssue = async (id) => {
    try {
      await adminApi.resolveIssue(id, token);
      setActionFeedback({
        type: 'success',
        message: 'Issue report marked as RESOLVED.'
      });
      loadDashboardData();
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (err) {
      setActionFeedback({ type: 'error', message: err.message || 'Failed to resolve issue' });
    }
  };

  const allPending = [
    ...(pendingData.providers || []).map((p) => ({ ...p, org_type: 'PROVIDER' })),
    ...(pendingData.ngos || []).map((n) => ({ ...n, org_type: 'NGO' }))
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-700 to-indigo-800 rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-purple-800/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-md mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Platform Governance & Moderation
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">PlateShare Administrator Console</h1>
          <p className="mt-1 text-purple-100 text-sm max-w-xl">
            Review FSSAI food safety licenses, verify NGO registrations, moderate listings, and resolve customer issues.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 text-center border border-white/10">
            <p className="text-2xl font-bold">{allPending.length}</p>
            <p className="text-xs text-purple-100 uppercase">Pending Audits</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 text-center border border-white/10">
            <p className="text-2xl font-bold">{issues.length}</p>
            <p className="text-xs text-purple-100 uppercase">Reported Issues</p>
          </div>
        </div>
      </div>

      {/* Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between border ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : actionFeedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button onClick={() => setActionFeedback(null)} className="font-bold underline ml-2">
            Dismiss
          </button>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('VERIFICATIONS')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'VERIFICATIONS'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Verifications Queue ({allPending.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('LISTINGS')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'LISTINGS'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Utensils className="w-4 h-4" />
            <span>Listings Moderation ({listings.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('ISSUES')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'ISSUES'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>Reported Issues ({issues.length})</span>
          </button>
        </div>

        <button
          onClick={loadDashboardData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="py-20 text-center text-slate-400">
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Loading administration records...
        </div>
      ) : activeTab === 'VERIFICATIONS' ? (
        /* TAB 1: PENDING ORGANIZATIONS VERIFICATION */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Organization Verification Requests</h2>
            <p className="text-xs text-slate-500">
              Rule 7: Providers and NGOs must be admin-verified before publishing listings or claiming bulk food.
            </p>
          </div>

          {allPending.length === 0 ? (
            <div className="p-12 text-center text-slate-500 text-sm">
              <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="font-semibold text-slate-800">Verification Queue is Clear</p>
              <p className="text-xs mt-1">All registered providers and NGOs have been audited.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {allPending.map((item) => (
                <div
                  key={item.id}
                  className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-slate-50 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.org_type === 'PROVIDER'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {item.org_type}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{item.organization_name}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span><strong>Contact / User:</strong> {item.user_email || item.contact_person}</span>
                      <span>•</span>
                      <span>
                        <strong>License / Reg:</strong>{' '}
                        <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-mono text-[11px]">
                          {item.fssai_or_license_number || item.registration_number || 'N/A'}
                        </code>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {item.approximate_area || item.address_text}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() =>
                        handleDecision(
                          item.org_type.toLowerCase(),
                          item.id,
                          'VERIFIED',
                          item.organization_name
                        )
                      }
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() =>
                        handleDecision(
                          item.org_type.toLowerCase(),
                          item.id,
                          'REJECTED',
                          item.organization_name
                        )
                      }
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'LISTINGS' ? (
        /* TAB 2: LISTINGS MODERATION */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm space-y-4 p-6">
          <div className="flex justify-between items-center flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Platform Surplus Listings Moderation</h2>
              <p className="text-xs text-slate-500">Inspect food safety parameters and remove non-compliant items.</p>
            </div>

            {/* Filter pills */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              {['ALL', 'AVAILABLE', 'RESERVED', 'COMPLETED', 'CANCELLED', 'EXPIRED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setListingStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    listingStatusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {listings.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                No listings found matching '{listingStatusFilter}'
              </div>
            ) : (
              listings.map((l) => (
                <div key={l.id} className="py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          l.status === 'AVAILABLE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : l.status === 'RESERVED'
                            ? 'bg-amber-100 text-amber-800'
                            : l.status === 'COMPLETED'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {l.status}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm">{l.title}</h4>
                    </div>
                    <p className="text-xs text-slate-500">
                      Provider: <strong>{l.provider_name || 'Verified Provider'}</strong> • {l.food_type} ({l.available_quantity || l.quantity} {l.unit}) • {l.approximate_area}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700">
                      {l.pricing_mode === 'DISCOUNTED' ? `₹${l.price}` : 'Free'}
                    </span>
                    {l.status !== 'CANCELLED' && (
                      <button
                        onClick={() => handleRemoveListing(l.id, l.title)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* TAB 3: REPORTED ISSUES & FEEDBACK */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Reported Issues & Complaints</h2>
            <p className="text-xs text-slate-500">
              Customer issue reports regarding food quality, packaging, hygiene, or provider availability.
            </p>
          </div>

          {issues.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-sm">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="font-semibold text-slate-800">Zero Outstanding Issues</p>
              <p className="text-xs mt-1">No hygiene or quality complaints have been flagged.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {issues.map((iss) => (
                <div key={iss.id} className="py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-800">
                        {iss.issue_type}
                      </span>
                      <div className="flex items-center text-amber-400">
                        {[...Array(iss.rating || 5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                        ))}
                      </div>
                      <span className="text-xs text-slate-400">
                        Status: <strong className={iss.status === 'RESOLVED' ? 'text-emerald-600' : 'text-amber-600'}>{iss.status}</strong>
                      </span>
                    </div>

                    <p className="text-xs font-bold text-slate-800">
                      Listing: {iss.listing_title} (Provider: {iss.reviewee_name})
                    </p>

                    {iss.issue_description && (
                      <p className="text-xs text-red-700 bg-red-50 p-2 rounded-xl border border-red-100 max-w-xl">
                        "{iss.issue_description}"
                      </p>
                    )}

                    {iss.comment && (
                      <p className="text-xs text-slate-600">Review: "{iss.comment}"</p>
                    )}

                    <p className="text-[11px] text-slate-400">
                      Reported by {iss.reviewer_name} ({iss.reviewer_email})
                    </p>
                  </div>

                  {iss.status !== 'RESOLVED' && (
                    <button
                      onClick={() => handleResolveIssue(iss.id)}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
                    >
                      Resolve Issue
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
