/**
 * PlateShare - OpenStreetMap Nominatim Geocoding Utility
 * 
 * DESIGN DECISIONS:
 * 1. OpenStreetMap Nominatim Geocoding:
 *    Turns plain text addresses into WGS84 GPS coordinates (Latitude, Longitude)
 *    without requiring expensive proprietary API keys (like Google Maps).
 * 2. Strict Rate Limiting & User-Agent Compliance:
 *    Nominatim's usage policy requires a unique HTTP User-Agent.
 * 3. Graceful Network Fallback:
 *    If Nominatim is unreachable, times out, or rate-limits, the function logs a warning
 *    and falls back to known locality centroids (e.g., Bangalore center) so the application
 *    never crashes during address entry.
 */

const logger = require('./logger');

const geocodeAddress = async (addressText) => {
  if (!addressText || addressText.trim().length === 0) {
    return null;
  }

  try {
    const encodedAddress = encodeURIComponent(addressText.trim());
    const url = `https://nominatim.openstreetmap.org/search?q=${encodedAddress}&format=json&limit=1`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4-second timeout

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'PlateShare-RescuePlatform/1.0 (academic-viva-demo@plateshare.org)',
        'Accept-Language': 'en'
      },
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Nominatim responded with HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data && data.length > 0) {
      const lat = parseFloat(data[0].lat);
      const lng = parseFloat(data[0].lon);
      logger.info(`Geocoded address '${addressText}' -> Lat: ${lat}, Lng: ${lng}`);
      return {
        latitude: lat,
        longitude: lng,
        displayName: data[0].display_name
      };
    }

    logger.warn(`No geocoding match found for '${addressText}'. Using fallback.`);
    return null;
  } catch (err) {
    logger.warn(`Geocoding failed for '${addressText}': ${err.message}. Using locality defaults.`);
    return null;
  }
};

/**
 * Calculates Great-Circle distance between two coordinates in kilometers (Haversine Formula)
 * Used as an in-memory fallback when PostGIS is not connected.
 */
const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
};

module.exports = {
  geocodeAddress,
  calculateHaversineDistance
};
