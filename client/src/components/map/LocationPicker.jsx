import { useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed, Search } from 'lucide-react';

const pinIcon = L.divIcon({
  className: 'location-pin-marker',
  html: `<div style="background:#dc2626;width:18px;height:18px;border-radius:9999px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const ClickHandler = ({ onSelect }) => {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(4)), Number(e.latlng.lng.toFixed(4)));
    },
  });
  return null;
};

const RecenterHelper = ({ lat, lng }) => {
  const map = useMap();
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    map.setView([lat, lng], map.getZoom());
  }
  return null;
};

const LocationPicker = ({
  lat,
  lng,
  city,
  area,
  onChange,
  label = 'Approximate Map Location (Click map or search area)',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  const parsedLat = Number.isFinite(Number(lat)) && lat !== '' ? Number(lat) : 12.9716;
  const parsedLng = Number.isFinite(Number(lng)) && lng !== '' ? Number(lng) : 77.5946;
  const hasPin = lat !== '' && lng !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));

  const handleMapClick = (newLat, newLng) => {
    setGeoMessage(`Pinned coordinates: ${newLat}, ${newLng}`);
    onChange({ lat: newLat, lng: newLng, city, area });
  };

  const handleSearchPlace = async () => {
    const q = searchQuery.trim() || [area, city].filter(Boolean).join(', ');
    if (!q) {
      setGeoMessage('Enter a city or area name to locate on OpenStreetMap.');
      return;
    }

    setSearching(true);
    setGeoMessage('');
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) {
        const hit = data[0];
        const newLat = Number(Number(hit.lat).toFixed(4));
        const newLng = Number(Number(hit.lon).toFixed(4));
        onChange({ lat: newLat, lng: newLng, city, area });
        setGeoMessage(`Found: ${hit.display_name.split(',').slice(0, 3).join(',')}`);
      } else {
        setGeoMessage('Location not found. Try clicking directly on the map.');
      }
    } catch {
      setGeoMessage('Geocoding lookup unavailable. Click the map directly to set coordinates.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is not supported.');
      return;
    }
    setGeoMessage('Detecting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = Number(pos.coords.latitude.toFixed(2));
        const newLng = Number(pos.coords.longitude.toFixed(2));
        onChange({ lat: newLat, lng: newLng, city, area });
        setGeoMessage(`Approximate location set (${newLat}, ${newLng}).`);
      },
      () => {
        setGeoMessage('Location permission denied. Click on the map or search a city instead.');
      }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        <button
          type="button"
          onClick={handleUseMyLocation}
          className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Use Approximate GPS
        </button>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search neighborhood or hospital on OpenStreetMap..."
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
        />
        <button
          type="button"
          onClick={handleSearchPlace}
          disabled={searching}
          className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 flex items-center gap-1 disabled:opacity-60"
        >
          <Search className="w-3.5 h-3.5" />
          {searching ? 'Finding...' : 'Locate'}
        </button>
      </div>

      <div className="h-52 w-full rounded-xl overflow-hidden border border-slate-200">
        <MapContainer center={[parsedLat, parsedLng]} zoom={12} className="w-full h-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onSelect={handleMapClick} />
          <RecenterHelper lat={parsedLat} lng={parsedLng} />
          {hasPin && <Marker position={[parsedLat, parsedLng]} icon={pinIcon} />}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          Coordinates: {hasPin ? `${parsedLat}, ${parsedLng}` : 'Not pinned (optional)'}
        </span>
        {geoMessage && <span className="text-slate-700 font-medium">{geoMessage}</span>}
      </div>
    </div>
  );
};

export default LocationPicker;
