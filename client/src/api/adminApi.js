/**
 * PlateShare - Admin Governance API Client Wrapper
 */

export const adminApi = {
  // Get pending organization verification requests
  getPendingVerifications: async (token) => {
    const res = await fetch('/api/v1/admin/verifications/pending', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load verification requests');
    return body.data;
  },

  // Approve or Reject an organization
  decideVerification: async ({ type, id, status, notes }, token) => {
    const res = await fetch(`/api/v1/admin/verifications/${type}/${id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status, notes })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to update verification status');
    return body.data;
  },

  // Get all listings for moderation
  getAllListings: async (status = 'ALL', token) => {
    const url = status && status !== 'ALL' ? `/api/v1/admin/listings?status=${status}` : '/api/v1/admin/listings';
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load listings for moderation');
    return body.data;
  },

  // Moderate / Remove a listing
  removeListing: async (id, reason, token) => {
    const res = await fetch(`/api/v1/admin/listings/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ reason })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to remove listing');
    return body.data;
  },

  // Get reported issues
  getReportedIssues: async (token) => {
    const res = await fetch('/api/v1/admin/issues', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load reported issues');
    return body.data;
  },

  // Resolve an issue
  resolveIssue: async (id, token) => {
    const res = await fetch(`/api/v1/admin/issues/${id}/resolve`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to resolve issue');
    return body.data;
  }
};
