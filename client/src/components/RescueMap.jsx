import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Clock, Utensils, AlertTriangle } from 'lucide-react';

// Fix for default Leaflet marker icons in React Vite bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
});

// Custom colored HTML DivIcon generator based on urgency
const createUrgencyIcon = (urgencyHours, isSelected) => {
  let bgColor = '#16a34a'; // green > 6h
  let ringColor = 'rgba(22, 163, 74, 0.3)';

  if (urgencyHours <= 2) {
    bgColor = '#dc2626'; // red <= 2h
    ringColor = 'rgba(220, 38, 38, 0.4)';
  } else if (urgencyHours <= 6) {
    bgColor = '#d97706'; // amber 2-6h
    ringColor = 'rgba(217, 119, 6, 0.4)';
  }

  const border = isSelected ? 'border: 3px solid #ffffff; box-shadow: 0 0 0 3px #16a34a;' : '';

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background-color: ${bgColor};
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 14px;
        font-weight: bold;
        box-shadow: 0 4px 10px ${ringColor};
        ${border}
        cursor: pointer;
      ">
        🍲
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18]
  });
};

// Component to dynamically re-center map when coordinates change
const MapRecenter = ({ lat, lng, selectedListing }) => {
  const map = useMap();
  useEffect(() => {
    if (selectedListing?.latitude && selectedListing?.longitude) {
      map.flyTo([selectedListing.latitude, selectedListing.longitude], 15, { duration: 1.2 });
    } else if (lat != null && lng != null) {
      map.flyTo([lat, lng], 13, { duration: 0.8 });
    }
  }, [lat, lng, selectedListing, map]);
  return null;
};

// Allow clicking the map to manually update the search center
const MapClickHandler = ({ onLocationSelect }) => {
  useMapEvents({
    click: (e) => {
      if (onLocationSelect) {
        onLocationSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    }
  });
  return null;
};

// Map error boundary component to ensure graceful list fallback
class MapErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full rounded-3xl bg-slate-100 flex flex-col items-center justify-center p-6 text-center border border-slate-200">
          <AlertTriangle className="w-8 h-8 text-amber-500 mb-2" />
          <h4 className="text-sm font-bold text-slate-800">Map view unavailable</h4>
          <p className="text-xs text-slate-500 max-w-xs mt-1">
            WebGL or map tile engine could not render on this display. You can browse all surplus items in the list view below.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

const RescueMap = ({ userLocation, radiusKm, listings = [], selectedListing, onSelectListing, onReserve, onLocationSelect }) => {
  const lat = userLocation?.lat ?? 12.9716;
  const lng = userLocation?.lng ?? 77.5946;
  const center = [lat, lng];

  return (
    <MapErrorBoundary>
      <div className="h-full w-full rounded-3xl overflow-hidden border border-slate-200 shadow-sm relative z-0 min-h-[350px]">
        <MapContainer
          center={center}
          zoom={13}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapRecenter lat={lat} lng={lng} selectedListing={selectedListing} />
          <MapClickHandler onLocationSelect={onLocationSelect} />

          {/* User Search Radius Circle */}
          <Circle
            center={center}
            radius={radiusKm * 1000}
            pathOptions={{
              color: '#16a34a',
              fillColor: '#22c55e',
              fillOpacity: 0.08,
              weight: 1.5,
              dashArray: '4, 4'
            }}
          />

          {/* User Location Center Marker */}
          <Marker
            position={center}
            icon={L.divIcon({
              className: 'user-pin',
              html: `
                <div style="
                  background-color: #2563eb;
                  width: 20px;
                  height: 20px;
                  border-radius: 50%;
                  border: 3px solid #ffffff;
                  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.3);
                "></div>
              `,
              iconSize: [20, 20],
              iconAnchor: [10, 10]
            })}
          >
            <Popup>
              <div className="text-xs font-semibold text-slate-800 p-1">
                Your Search Center ({radiusKm} km radius)
              </div>
            </Popup>
          </Marker>

          {/* Surplus Food Listing Markers */}
          {listings.map((item) => {
            if (!item.latitude || !item.longitude) return null;
            const hoursRemaining = Math.max(
              0.1,
              (new Date(item.expires_at).getTime() - Date.now()) / (1000 * 60 * 60)
            );
            const isSelected = selectedListing?.id === item.id;

            return (
              <Marker
                key={item.id}
                position={[item.latitude, item.longitude]}
                icon={createUrgencyIcon(hoursRemaining, isSelected)}
                eventHandlers={{
                  click: () => onSelectListing && onSelectListing(item)
                }}
              >
                <Popup>
                  <div className="p-1 space-y-2 min-w-[200px]">
                    <div className="flex justify-between items-start gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                        {item.food_type}
                      </span>
                      {hoursRemaining <= 2 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-800">
                          Urgent (&lt;2h)
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-500">
                          {Math.round(hoursRemaining)}h left
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-slate-900 text-sm leading-tight">{item.title}</h4>

                    <div className="text-[11px] text-slate-600 space-y-1">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{item.approximate_area} ({item.distance_km} km)</span>
                      </div>
                      <div className="flex items-center gap-1 font-semibold text-slate-800">
                        <Utensils className="w-3 h-3 text-slate-400" />
                        <span>{item.available_quantity || item.quantity} {item.unit} available</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-brand-600">
                        {item.pricing_mode === 'DISCOUNTED' ? `₹${item.price}` : 'Free Rescue'}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onReserve ? onReserve(item) : alert(`Reserve: ${item.title}`);
                        }}
                        className="px-3 py-1 rounded-lg bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 transition"
                      >
                        Reserve
                      </button>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </MapErrorBoundary>
  );
};

export default RescueMap;
