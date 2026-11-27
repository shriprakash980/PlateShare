import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

const UnauthorizedPage = () => {
  const { user, getRoleDashboardRoute } = useAuth();

  return (
    <div className="flex-grow flex items-center justify-center p-6 bg-slate-50">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900">Access Denied (403)</h1>
        <p className="text-sm text-slate-600">
          Your current account role <span className="font-semibold text-slate-800">({user?.role || 'Guest'})</span> is not authorized to access this section of PlateShare.
        </p>

        <div className="pt-2">
          <Link
            to={user ? getRoleDashboardRoute(user.role) : '/login'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            <ArrowLeft className="w-4 h-4" /> Return to My Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
