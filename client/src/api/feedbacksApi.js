/**
 * PlateShare - Feedbacks API Client Wrapper
 */

export const feedbacksApi = {
  create: async (data, token) => {
    const res = await fetch('/api/v1/feedbacks', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    const body = await res.json();
    if (!res.ok) {
      const details = body.errors?.map((e) => e.message).join(', ');
      throw new Error(details || body.message || 'Failed to submit feedback');
    }
    return body.data;
  },

  getAdminIssues: async (token) => {
    const res = await fetch('/api/v1/feedbacks/issues', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load reported issues');
    return body.data;
  }
};
