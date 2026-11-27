/**
 * PlateShare - Notifications API Client Wrapper
 */

export const notificationsApi = {
  getMy: async (token) => {
    const res = await fetch('/api/v1/notifications', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load notifications');
    return body.data;
  },

  getUnreadCount: async (token) => {
    const res = await fetch('/api/v1/notifications/unread-count', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to get unread count');
    return body.data?.count || 0;
  },

  markAsRead: async (id, token) => {
    const res = await fetch(`/api/v1/notifications/${id}/read`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to mark notification read');
    return body.data;
  },

  markAllAsRead: async (token) => {
    const res = await fetch('/api/v1/notifications/read-all', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to mark all read');
    return body.data;
  }
};
