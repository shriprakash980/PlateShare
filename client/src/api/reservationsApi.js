/**
 * PlateShare - Reservations API Client Wrapper
 */

export const reservationsApi = {
  // Create a reservation (Partial or Bulk)
  create: async ({ listingId, quantity }, token) => {
    const res = await fetch('/api/v1/reservations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ listingId, quantity: Number(quantity) })
    });
    const body = await res.json();
    if (!res.ok) {
      const details = body.errors?.map((e) => e.message).join(', ');
      throw new Error(details || body.message || 'Failed to create reservation');
    }
    return body.data;
  },

  // Get current user's reservations
  getMy: async (token) => {
    const res = await fetch('/api/v1/reservations/my', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to fetch your reservations');
    return body.data;
  },

  // Get provider's incoming reservations
  getProviderReservations: async (token) => {
    const res = await fetch('/api/v1/reservations/provider', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to fetch incoming reservations');
    return body.data;
  },

  // Provider verifies 6-digit code and completes handover
  confirmPickup: async ({ pickupCode }, token) => {
    const res = await fetch('/api/v1/reservations/confirm-pickup', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ pickupCode: String(pickupCode).trim() })
    });
    const body = await res.json();
    if (!res.ok) {
      const details = body.errors?.map((e) => e.message).join(', ');
      throw new Error(details || body.message || 'Pickup verification failed');
    }
    return body.data;
  },

  // Cancel reservation
  cancel: async (id, reason, token) => {
    const res = await fetch(`/api/v1/reservations/${id}/cancel`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ reason })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to cancel reservation');
    return body.data;
  },

  // Get single reservation by ID
  getById: async (id, token) => {
    const res = await fetch(`/api/v1/reservations/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load reservation details');
    return body.data;
  }
};
