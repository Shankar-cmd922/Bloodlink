import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';

const createDonorIcon = (bloodGroup, available) =>
  L.divIcon({
    className: 'custom-donor-marker',
    html: `<div style="background:${
      available ? '#dc2626' : '#64748b'
    };color:#fff;font-weight:700;font-size:11px;padding:3px 7px;border-radius:9999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);white-space:nowrap;">${bloodGroup}</div>`,
    iconSize: [38, 26],
    iconAnchor: [19, 13],
  });

const createCenterIcon = () =>
  L.divIcon({
    className: 'custom-center-marker',
    html: `<div style="background:#1d4ed8;width:14px;height:14px;border-radius:9999px;border:3px solid #fff;box-shadow:0 0 0 3px rgba(29,78,216,0.3);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

const MapRecenter = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.setView(center, zoom);
    }
  }, [center, zoom, map]);
  return null;
};

const DonorMap = ({ donors = [], searchCenter = null, radiusKm = 0, heightClass = 'h-96' }) => {
  const mappableDonors = donors.filter(
    (d) =>
      Number.isFinite(d.location?.approxLat) && Number.isFinite(d.location?.approxLng)
  );

  const defaultCenter =
    searchCenter && Number.isFinite(searchCenter.lat) && Number.isFinite(searchCenter.lng)
      ? [searchCenter.lat, searchCenter.lng]
      : mappableDonors.length > 0
      ? [mappableDonors[0].location.approxLat, mappableDonors[0].location.approxLng]
      : [12.9716, 77.5946]; // Default Bengaluru center

  return (
    <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100`}>
      <MapContainer center={defaultCenter} zoom={12} className="w-full h-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapRecenter center={defaultCenter} zoom={12} />

        {searchCenter && Number.isFinite(searchCenter.lat) && Number.isFinite(searchCenter.lng) && (
          <>
            <Marker
              position={[searchCenter.lat, searchCenter.lng]}
              icon={createCenterIcon()}
            >
              <Popup>
                <div className="text-xs font-semibold text-slate-800">Search Center</div>
              </Popup>
            </Marker>
            {Number(radiusKm) > 0 && (
              <Circle
                center={[searchCenter.lat, searchCenter.lng]}
                radius={Number(radiusKm) * 1000}
                pathOptions={{ color: '#dc2626', fillColor: '#dc2626', fillOpacity: 0.08 }}
              />
            )}
          </>
        )}

        {mappableDonors.map((donor) => (
          <Marker
            key={donor._id}
            position={[donor.location.approxLat, donor.location.approxLng]}
            icon={createDonorIcon(donor.bloodGroup, donor.availability)}
          >
            <Popup>
              <div className="text-xs space-y-1 min-w-[160px]">
                <p className="font-bold text-slate-900">{donor.displayName}</p>
                <p className="text-red-700 font-semibold">Blood Group: {donor.bloodGroup}</p>
                <p className="text-slate-600">
                  Approx. Area: {donor.location.area ? `${donor.location.area}, ` : ''}
                  {donor.location.city}
                </p>
                <p className="text-slate-500">
                  Status: {donor.availability ? 'Available' : 'Unavailable'} ·{' '}
                  {donor.verificationStatus}
                </p>
                {donor.distanceKm !== null && (
                  <p className="text-slate-600 font-medium">~{donor.distanceKm} km away</p>
                )}
                {donor.contact?.phone && (
                  <p className="text-slate-800 font-medium">
                    Phone:{' '}
                    <a href={`tel:${donor.contact.phone}`} className="text-red-600 underline">
                      {donor.contact.phone}
                    </a>
                  </p>
                )}
                {donor.contact?.email && (
                  <p className="text-slate-800 font-medium">
                    Email:{' '}
                    <a href={`mailto:${donor.contact.email}`} className="text-red-600 underline">
                      {donor.contact.email}
                    </a>
                  </p>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};

export default DonorMap;
