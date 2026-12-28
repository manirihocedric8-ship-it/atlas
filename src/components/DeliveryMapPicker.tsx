import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Map, AdvancedMarker, Pin, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  LocateFixed,
  MapPin,
  Search,
  ExternalLink,
  AlertTriangle,
  MessageCircle,
  Loader2,
  Navigation,
  Edit3
} from 'lucide-react';
import {
  ATLAS_STORE_ORIGIN,
  buildGoogleMapsPinLink,
  KIGALI_POLYGON_VERTICES
} from '../data/rwandaLocations.ts';
import { buildOutsideKigaliWhatsAppUrl } from '../utils/deliveryCalculator.ts';

export interface MapGeocodeResult {
  isInKigali: boolean;
  outsideReason?: string;
  street: string;
  landmark: string;
  city: string;
  district: string;
  sector: string;
  formattedAddress?: string;
  latitude: number;
  longitude: number;
  mapsLink: string | null;
  geocodeMetadata?: {
    district?: string;
    province?: string;
    city?: string;
    formattedAddress?: string;
  };
  fallbackToManual?: boolean;
  apiError?: boolean;
}

interface DeliveryMapPickerProps {
  lat: number | null;
  lng: number | null;
  street: string;
  landmark: string;
  district: string;
  sector: string;
  isInKigali: boolean;
  hasMapInteraction: boolean;
  customerName: string;
  amountRwf: number;
  productSummary: string;
  whatsappNumber?: string;
  onPinResolved: (result: MapGeocodeResult) => void;
  onSwitchToManual?: () => void;
}

export const KIGALI_INITIAL_CENTER = { lat: -1.9403, lng: 29.8739 };

const KigaliBoundaryOverlay: React.FC = () => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib) return;
    const PolygonCtor = (mapsLib as any).Polygon || (window as any).google?.maps?.Polygon;
    if (!PolygonCtor) return;

    const poly = new PolygonCtor({
      paths: KIGALI_POLYGON_VERTICES,
      strokeColor: '#059669',
      strokeOpacity: 0.75,
      strokeWeight: 2,
      fillColor: '#10B981',
      fillOpacity: 0.08,
      clickable: false
    });
    poly.setMap(map);

    return () => {
      poly.setMap(null);
    };
  }, [map, mapsLib]);

  return null;
};

const MapCameraController: React.FC<{
  target: { lat: number; lng: number } | null;
  panTrigger: number;
}> = ({ target, panTrigger }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target || panTrigger === 0) return;
    map.panTo(target);
  }, [map, target, panTrigger]);

  return null;
};

const PlacesLibraryBridge: React.FC<{
  onReady: (lib: any) => void;
}> = ({ onReady }) => {
  const lib = useMapsLibrary('places');
  useEffect(() => {
    onReady(lib || null);
  }, [lib, onReady]);
  return null;
};

export const DeliveryMapPicker: React.FC<DeliveryMapPickerProps> = ({
  lat,
  lng,
  street,
  landmark,
  district,
  sector,
  isInKigali,
  hasMapInteraction,
  customerName,
  amountRwf,
  productSummary,
  whatsappNumber = '0784712373',
  onPinResolved,
  onSwitchToManual
}) => {
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasApiKey = Boolean(mapsApiKey);
  const [placesLib, setPlacesLib] = useState<any>(null);

  const pinLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : KIGALI_INITIAL_CENTER.lat;
  const pinLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : KIGALI_INITIAL_CENTER.lng;
  const mapsLink = buildGoogleMapsPinLink(pinLat, pinLng) || `https://maps.google.com/?q=${pinLat.toFixed(6)},${pinLng.toFixed(6)}`;

  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [geocodeFailedBanner, setGeocodeFailedBanner] = useState(false);
  const [quotaError, setQuotaError] = useState(false);
  const [panTarget, setPanTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [panTrigger, setPanTrigger] = useState(0);

  // Places Autocomplete state
  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState<Array<{ placeId: string; primaryText: string; secondaryText: string; raw: any }>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const sessionTokenRef = useRef<any>(null);
  const lastFetchedKeyRef = useRef<string>('');

  useEffect(() => {
    const onQuota = () => setQuotaError(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const triggerPanTo = useCallback((nextLat: number, nextLng: number) => {
    setPanTarget({ lat: nextLat, lng: nextLng });
    setPanTrigger((c) => c + 1);
  }, []);

  const resolveCoordinates = useCallback(
    async (nextLat: number, nextLng: number, opts?: { panMap?: boolean }) => {
      const roundedLat = Math.round(nextLat * 1000000) / 1000000;
      const roundedLng = Math.round(nextLng * 1000000) / 1000000;
      if (opts?.panMap) {
        triggerPanTo(roundedLat, roundedLng);
      }

      setGeocoding(true);
      setGeoError('');
      setGeocodeFailedBanner(false);

      try {
        const res = await fetch('/api/maps/reverse-geocode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: roundedLat, lng: roundedLng })
        });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('application/json')) {
          throw new Error('Geocoding function unavailable');
        }
        const data = await res.json();
        if (!res.ok || data.apiError || data.fallbackToManual) {
          setGeocodeFailedBanner(Boolean(data.apiError || data.fallbackToManual));
          if (data.statusCode === 429 || data.statusCode === 403) {
            setQuotaError(true);
          }
        }
        onPinResolved({
          isInKigali: Boolean(data.isInKigali),
          outsideReason: data.outsideReason,
          street: String(data.street || ''),
          landmark: String(data.landmark || ''),
          city: String(data.city || (data.isInKigali ? 'Kigali' : 'Outside Kigali')),
          district: String(data.district || (data.isInKigali ? 'Nyarugenge' : 'Outside Kigali')),
          sector: String(data.sector || ''),
          formattedAddress: data.formattedAddress,
          latitude: roundedLat,
          longitude: roundedLng,
          mapsLink: data.mapsLink || buildGoogleMapsPinLink(roundedLat, roundedLng),
          geocodeMetadata: {
            district: data.district,
            province: data.province,
            city: data.city,
            formattedAddress: data.formattedAddress
          },
          fallbackToManual: Boolean(data.fallbackToManual),
          apiError: Boolean(data.apiError)
        });
      } catch {
        setGeocodeFailedBanner(true);
        setGeoError('Address lookup failed. You can enter street & landmark manually below.');
        onPinResolved({
          isInKigali: true,
          street,
          landmark,
          city: 'Kigali',
          district: district || 'Nyarugenge',
          sector: sector || 'Nyarugenge',
          latitude: roundedLat,
          longitude: roundedLng,
          mapsLink: buildGoogleMapsPinLink(roundedLat, roundedLng),
          fallbackToManual: true,
          apiError: true
        });
      } finally {
        setGeocoding(false);
      }
    },
    [district, landmark, onPinResolved, sector, street, triggerPanTo]
  );

  // Debounced Google Places Autocomplete (New)
  useEffect(() => {
    const query = searchText.trim();
    if (!placesLib || query.length < 3 || quotaError) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      if (lastFetchedKeyRef.current === query.toLowerCase()) return;
      lastFetchedKeyRef.current = query.toLowerCase();

      try {
        setSearchingPlaces(true);
        const placesAny = placesLib as any;
        if (!sessionTokenRef.current && placesAny.AutocompleteSessionToken) {
          sessionTokenRef.current = new placesAny.AutocompleteSessionToken();
        }
        if (!placesAny.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
          setSearchingPlaces(false);
          return;
        }
        const resp = await placesAny.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['rw'],
          locationBias: {
            north: -1.785,
            south: -2.075,
            east: 30.285,
            west: 29.978
          }
        });
        const list = Array.isArray(resp?.suggestions)
          ? resp.suggestions
              .map((s: any) => {
                const pred = s?.placePrediction;
                if (!pred) return null;
                return {
                  placeId: String(pred.placeId || Math.random()),
                  primaryText: String(pred.mainText?.text || pred.text?.text || ''),
                  secondaryText: String(pred.secondaryText?.text || ''),
                  raw: pred
                };
              })
              .filter(Boolean)
          : [];
        setSuggestions(list);
        setShowSuggestions(list.length > 0);
      } catch {
        setSuggestions([]);
      } finally {
        setSearchingPlaces(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [placesLib, quotaError, searchText]);

  const handleSelectPlace = async (item: { placeId: string; primaryText: string; secondaryText: string; raw: any }) => {
    setShowSuggestions(false);
    setSearchText([item.primaryText, item.secondaryText].filter(Boolean).join(', '));
    try {
      const place = item.raw.toPlace();
      await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
      sessionTokenRef.current = null;
      lastFetchedKeyRef.current = '';
      const loc = place.location;
      if (loc) {
        const nextLat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const nextLng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        if (Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
          await resolveCoordinates(nextLat, nextLng, { panMap: true });
        }
      }
    } catch {
      setGeoError('Could not load selected place coordinates. Try tapping on the map directly.');
    }
  };

  // Explicit user-triggered geolocation ONLY
  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Location services are unavailable on this browser.');
      return;
    }
    setGeoError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        resolveCoordinates(pos.coords.latitude, pos.coords.longitude, { panMap: true });
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === 1
            ? 'Browser location permission was denied. Drag the pin or search your street instead.'
            : 'Unable to determine your GPS position. Tap the map or drag the pin to your house.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleFocusKigali = () => {
    resolveCoordinates(ATLAS_STORE_ORIGIN.lat, ATLAS_STORE_ORIGIN.lng, { panMap: true });
  };

  const whatsAppUrl = buildOutsideKigaliWhatsAppUrl({
    whatsappNumber,
    customerName,
    location: street || landmark || `${pinLat.toFixed(5)}, ${pinLng.toFixed(5)}`,
    productSummary,
    amountRwf
  });

  return (
    <div className="space-y-3">
      {/* Search + GPS Controls */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[14px] sm:text-xs font-bold text-slate-800">
            <MapPin className="w-4 h-4 text-orange-600 shrink-0" />
            <span>Kigali Delivery Map</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[13px] sm:text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-2xs"
            >
              <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
              <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
            </button>
            <button
              type="button"
              onClick={handleFocusKigali}
              className="px-2.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[13px] sm:text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              title="Center map pin in Kigali City"
            >
              <Navigation className="w-3 h-3 text-emerald-600" />
              <span>Focus Kigali</span>
            </button>
          </div>
        </div>

        {/* Places Autocomplete Search */}
        {hasApiKey && !quotaError && (
          <div className="relative">
            <PlacesLibraryBridge onReady={setPlacesLib} />
            <div className="relative flex items-center">
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search Kigali street, neighborhood, or landmark..."
                className="w-full min-h-[44px] sm:min-h-0 pl-9 sm:pl-8 pr-8 py-2 rounded-lg bg-white border border-slate-300 text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
              />
              {searchingPlaces && (
                <Loader2 className="w-3.5 h-3.5 text-orange-600 animate-spin absolute right-3" />
              )}
            </div>
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                {suggestions.map((s) => (
                  <button
                    key={s.placeId}
                    type="button"
                    onClick={() => handleSelectPlace(s)}
                    className="w-full text-left px-3 py-2.5 sm:py-2 hover:bg-orange-50 text-[14px] sm:text-xs transition-colors cursor-pointer"
                  >
                    <div className="font-bold text-slate-900">{s.primaryText}</div>
                    {s.secondaryText && <div className="text-[12.5px] sm:text-[11px] text-slate-500">{s.secondaryText}</div>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-[13px] sm:text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
          <span>Drag pin to your exact house so rider finds you fast.</span>
        </p>

        {geoError && (
          <div className="text-[13px] sm:text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            {geoError}
          </div>
        )}

        {/* Map Canvas */}
        {hasApiKey && !quotaError ? (
          <div className="w-full h-64 rounded-lg overflow-hidden border border-slate-300 relative">
            <Map
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={KIGALI_INITIAL_CENTER}
              defaultZoom={13}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              restriction={{
                latLngBounds: {
                  south: -2.85,
                  north: -1.05,
                  west: 28.85,
                  east: 30.92
                },
                strictBounds: false
              }}
              onClick={(ev) => {
                const ll = ev.detail?.latLng;
                if (ll) {
                  resolveCoordinates(ll.lat, ll.lng);
                }
              }}
            >
              <KigaliBoundaryOverlay />
              <MapCameraController target={panTarget} panTrigger={panTrigger} />

              {/* Atlas Store Origin Hub */}
              <AdvancedMarker
                position={{ lat: ATLAS_STORE_ORIGIN.lat, lng: ATLAS_STORE_ORIGIN.lng }}
                title={ATLAS_STORE_ORIGIN.name}
              >
                <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#F59E0B" />
              </AdvancedMarker>

              {/* Draggable Delivery Pin */}
              <AdvancedMarker
                position={{ lat: pinLat, lng: pinLng }}
                draggable={true}
                title="Drag pin to your exact house so rider finds you fast."
                onDragEnd={(ev) => {
                  const pos = ev.latLng;
                  if (pos) {
                    resolveCoordinates(pos.lat(), pos.lng());
                  }
                }}
              >
                <Pin background="#EA580C" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            </Map>

            {geocoding && (
              <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-800 flex items-center gap-1.5 shadow-sm">
                <Loader2 className="w-3 h-3 animate-spin text-orange-600" />
                <span>Resolving Kigali address...</span>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-2">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Interactive map unavailable — use manual Kigali address or GPS</span>
            </div>
            <p className="text-[11px]">
              You can tap "Use My Current Location" or switch to Type Address Manually without losing your entered contact details.
            </p>
            {onSwitchToManual && (
              <button
                type="button"
                onClick={onSwitchToManual}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                <span>Enter Address Manually</span>
              </button>
            )}
          </div>
        )}

        {/* Coordinates + Maps Link Readout */}
        <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1.5 text-[13px] sm:text-[11px] min-w-0">
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <span className="text-slate-500 block text-[11px] sm:text-[10px] uppercase font-bold">Latitude</span>
              <span className="font-mono font-bold text-slate-900 break-all">{pinLat.toFixed(6)}</span>
            </div>
            <div className="min-w-0">
              <span className="text-slate-500 block text-[11px] sm:text-[10px] uppercase font-bold">Longitude</span>
              <span className="font-mono font-bold text-slate-900 break-all">{pinLng.toFixed(6)}</span>
            </div>
          </div>
          <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap min-w-0">
            <span className="text-slate-500 font-medium shrink-0">Google Maps Link:</span>
            <a
              href={mapsLink}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-orange-600 hover:underline inline-flex items-center gap-1 min-w-0 max-w-full"
            >
              <span className="truncate">{mapsLink}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        </div>

        {/* Outside Kigali Warning */}
        {hasMapInteraction && !isInKigali && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 space-y-2 text-xs text-emerald-950">
            <div className="font-extrabold flex items-start gap-2 text-rose-700">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>Sorry, we deliver only in Kigali with automatic price. For outside Kigali, contact us on WhatsApp.</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Chat on WhatsApp ({whatsappNumber})</span>
              </a>
              <button
                type="button"
                onClick={handleFocusKigali}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold text-[11px] cursor-pointer"
              >
                Move Pin Inside Kigali
              </button>
            </div>
          </div>
        )}

        {/* Geocode Failed Fallback Notice */}
        {geocodeFailedBanner && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[13px] sm:text-[11px] text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0">Automatic street lookup was incomplete. Please review or edit your Street &amp; Landmark fields below.</span>
            {onSwitchToManual && (
              <button
                type="button"
                onClick={onSwitchToManual}
                className="px-3 py-1.5 sm:px-2 sm:py-1 rounded bg-amber-700 text-white font-bold shrink-0 cursor-pointer"
              >
                Edit Manually
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
