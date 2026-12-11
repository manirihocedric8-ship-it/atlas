import React, { useState, useEffect } from 'react';
import { Map, AdvancedMarker, Pin, useMap } from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, RotateCcw, Store } from 'lucide-react';
import { ATLAS_STORE_ORIGIN } from '../data/rwandaLocations.ts';

interface DeliveryMapPickerProps {
  lat: number;
  lng: number;
  district: string;
  sector?: string;
  distanceKm: number;
  onChange: (coords: { lat: number; lng: number }) => void;
  onResetToZoneCenter: () => void;
  quotaExceeded?: boolean;
}

const CameraSync: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
};

export const DeliveryMapPicker: React.FC<DeliveryMapPickerProps> = ({
  lat,
  lng,
  district,
  sector,
  distanceKm,
  onChange,
  onResetToZoneCenter,
  quotaExceeded = false
}) => {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const hasApiKey = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim());

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('GPS location is not supported on this device/browser.');
      return;
    }
    setGeoError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({
          lat: Math.round(pos.coords.latitude * 1000000) / 1000000,
          lng: Math.round(pos.coords.longitude * 1000000) / 1000000
        });
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === 1
            ? 'Location permission denied. Tap or drag the map pin manually.'
            : 'Could not lock GPS signal. Tap on the map to drop your pin.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden space-y-2 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
          <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
          <span>Exact Delivery Pin ({distanceKm.toFixed(1)} km from Store)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={locating}
            className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <LocateFixed className={`w-3 h-3 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Locating...' : 'Use My GPS'}</span>
          </button>
          <button
            type="button"
            onClick={onResetToZoneCenter}
            className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            title="Center pin on selected District / Sector"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {geoError && (
        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          {geoError}
        </div>
      )}

      {hasApiKey && !quotaExceeded ? (
        <div className="w-full h-56 rounded-lg overflow-hidden border border-slate-300 relative">
          <Map
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={{ lat, lng }}
            defaultZoom={district === 'Nyarugenge' || district === 'Gasabo' || district === 'Kicukiro' ? 13 : 11}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            onClick={(ev) => {
              const latLng = ev.detail?.latLng;
              if (latLng) {
                onChange({
                  lat: Math.round(latLng.lat * 1000000) / 1000000,
                  lng: Math.round(latLng.lng * 1000000) / 1000000
                });
              }
            }}
          >
            <CameraSync lat={lat} lng={lng} />

            {/* Atlas Store Origin Hub Marker */}
            <AdvancedMarker
              position={{ lat: ATLAS_STORE_ORIGIN.lat, lng: ATLAS_STORE_ORIGIN.lng }}
              title={ATLAS_STORE_ORIGIN.name}
            >
              <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#F59E0B" />
            </AdvancedMarker>

            {/* Draggable Customer Delivery Pin */}
            <AdvancedMarker
              position={{ lat, lng }}
              draggable={true}
              title="Drag or click map to move your delivery pin"
              onDragEnd={(ev) => {
                const pos = ev.latLng;
                if (pos) {
                  onChange({
                    lat: Math.round(pos.lat() * 1000000) / 1000000,
                    lng: Math.round(pos.lng() * 1000000) / 1000000
                  });
                }
              }}
            >
              <Pin background="#EA580C" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          </Map>
        </div>
      ) : (
        <div className="w-full p-4 rounded-lg border border-slate-300 bg-white text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Store className="w-4 h-4 text-orange-600" />
            <span>Pinned Area: {sector ? `${sector}, ` : ''}{district}</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Interactive map unavailable right now; your delivery fee and coordinates are still tracked accurately using your selected Rwanda zone & GPS.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 px-0.5">
        <span>Tap map or drag orange pin to your gate</span>
        <span className="font-mono font-semibold text-slate-700">
          Pin: {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </div>
    </div>
  );
};
