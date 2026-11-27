/**
 * PlateShare - Listings API Client Wrapper
 * Handles multipart FormData uploads and JSON mutations
 */

export const listingsApi = {
  // Get all listings for the logged-in provider
  getMyListings: async (token) => {
    const res = await fetch('/api/v1/listings/my', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to fetch provider listings');
    return body.data;
  },

  // Get single listing details
  getById: async (id) => {
    const res = await fetch(`/api/v1/listings/${id}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to load listing details');
    return body.data;
  },

  // Create new listing using FormData for image uploads
  create: async (formData, token) => {
    const res = await fetch('/api/v1/listings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`
        // Notice: Do NOT set Content-Type header when sending FormData!
        // The browser automatically sets multipart/form-data with the correct boundary.
      },
      body: formData
    });
    const body = await res.json();
    if (!res.ok) {
      const details = body.errors?.map((e) => e.message).join(', ');
      throw new Error(details || body.message || 'Failed to publish food listing');
    }
    return body.data;
  },

  // Update listing (JSON)
  update: async (id, data, token) => {
    const res = await fetch(`/api/v1/listings/${id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    const body = await res.json();
    if (!res.ok) {
      const details = body.errors?.map((e) => e.message).join(', ');
      throw new Error(details || body.message || 'Failed to update food listing');
    }
    return body.data;
  },

  // Withdraw listing (AVAILABLE -> CANCELLED)
  withdraw: async (id, token) => {
    const res = await fetch(`/api/v1/listings/${id}/withdraw`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to withdraw food listing');
    return body.data;
  },

  // Geospatial Discovery: search nearby active surplus food listings
  searchNearby: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.lat !== undefined) query.set('lat', params.lat);
    if (params.lng !== undefined) query.set('lng', params.lng);
    if (params.radius !== undefined) query.set('radius', params.radius);
    if (params.foodType && params.foodType !== 'ALL') query.set('foodType', params.foodType);
    if (params.dietaryType && params.dietaryType !== 'ANY') query.set('dietaryType', params.dietaryType);
    if (params.pricingMode && params.pricingMode !== 'ALL') query.set('pricingMode', params.pricingMode);
    if (params.maxPrice) query.set('maxPrice', params.maxPrice);
    if (params.page) query.set('page', params.page);
    if (params.limit) query.set('limit', params.limit);

    const res = await fetch(`/api/v1/listings/search/nearby?${query.toString()}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || 'Failed to search nearby listings');
    return body.data;
  }
};
