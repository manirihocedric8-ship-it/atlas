/// <reference types="google.maps" />
import React, { useState, useEffect } from 'react';
import { Map, AdvancedMarker, Pin, InfoWindow, useMap } from '@vis.gl/react-google-maps';
import { Navigation, Phone, MapPin } from 'lucide-react';
import { Order } from '../types/index.ts';
import { ATLAS_STORE_ORIGIN, getRwandaDistrict } from '../data/rwandaLocations.ts';
import { formatRWF } from '../utils/formatters.ts';

interface DeliveryRouteMapProps {
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  heightClass?: string;
}

function resolveOrderCoords(order: Order): { lat: number; lng: number } {
  if (
    typeof order.delivery_lat === 'number' &&
    Number.isFinite(order.delivery_lat) &&
    typeof order.delivery_lng === 'number' &&
    Number.isFinite(order.delivery_lng)
  ) {
    return { lat: order.delivery_lat, lng: order.delivery_lng };
  }
  const distObj = getRwandaDistrict(order.district);
  if (distObj) {
    const secObj = distObj.sectors.find(
      (s) => s.name.toLowerCase() === (order.sector || '').toLowerCase()
    );
    if (secObj) return secObj.center;
    return distObj.center;
  }
  return { lat: ATLAS_STORE_ORIGIN.lat, lng: ATLAS_STORE_ORIGIN.lng };
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${ATLAS_STORE_ORIGIN.lat},${ATLAS_STORE_ORIGIN.lng}&destination=${lat},${lng}&travelmode=driving`;
}

const MapFocusController: React.FC<{ selectedOrder: Order | null }> = ({ selectedOrder }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !selectedOrder) return;
    const coords = resolveOrderCoords(selectedOrder);
    map.panTo(coords);
  }, [map, selectedOrder]);
  return null;
};

export const DeliveryRouteMap: React.FC<DeliveryRouteMapProps> = ({
  orders,
  selectedOrderId,
  onSelectOrder,
  heightClass = 'h-72 sm:h-96'
}) => {
  const [markerRefs, setMarkerRefs] = useState<Record<string, google.maps.marker.AdvancedMarkerElement | null>>({});
  const hasApiKey = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim());

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || null;
  const selectedMarker = selectedOrderId ? markerRefs[selectedOrderId] || null : null;
  const selectedCoords = selectedOrder ? resolveOrderCoords(selectedOrder) : null;

  const setMarkerRef = (orderId: string, marker: google.maps.marker.AdvancedMarkerElement | null) => {
    setMarkerRefs((prev) => {
      if (prev[orderId] === marker) return prev;
      return { ...prev, [orderId]: marker };
    });
  };

  if (!hasApiKey) {
    return (
      <div className="rounded-xl bg-[#080E1A] border border-[#1E2E48] p-6 text-center space-y-2">
        <MapPin className="w-7 h-7 text-[#E5890A] mx-auto" />
        <div className="text-xs font-bold text-white">Customer Locations Ready for Navigation</div>
        <p className="text-[11px] text-slate-400">
          Select any delivery order to open turn-by-turn directions in Google Maps.
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#233554] bg-[#080E1A]`}>
      <Map
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={{ lat: ATLAS_STORE_ORIGIN.lat, lng: ATLAS_STORE_ORIGIN.lng }}
        defaultZoom={12}
        gestureHandling="greedy"
        streetViewControl={false}
      >
        <MapFocusController selectedOrder={selectedOrder} />

        {/* Store Dispatch Origin Marker */}
        <AdvancedMarker
          position={{ lat: ATLAS_STORE_ORIGIN.lat, lng: ATLAS_STORE_ORIGIN.lng }}
          title={ATLAS_STORE_ORIGIN.name}
        >
          <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#F59E0B" />
        </AdvancedMarker>

        {/* Customer Delivery Markers */}
        {orders.map((ord) => {
          const coords = resolveOrderCoords(ord);
          const isSelected = ord.id === selectedOrderId;
          const isDelivered = ord.tracking_stage === 'delivered' || ord.order_status === 'completed';
          return (
            <AdvancedMarker
              key={ord.id}
              ref={(m) => setMarkerRef(ord.id, m)}
              position={coords}
              title={`${ord.order_number} · ${ord.customer_name}`}
              onClick={() => onSelectOrder(ord.id)}
            >
              <Pin
                background={isSelected ? '#2563EB' : isDelivered ? '#10B981' : '#EA580C'}
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
                scale={isSelected ? 1.2 : 1}
              />
            </AdvancedMarker>
          );
        })}

        {selectedOrder && selectedMarker && selectedCoords && (
          <InfoWindow
            anchor={selectedMarker}
            onCloseClick={() => onSelectOrder('')}
          >
            <div className="text-slate-900 p-1 max-w-[230px] space-y-1.5 text-xs">
              <div className="font-extrabold text-slate-950">
                {selectedOrder.order_number} · {selectedOrder.customer_name}
              </div>
              <div className="text-[11px] text-slate-600 leading-snug">
                {[selectedOrder.district, selectedOrder.sector, selectedOrder.cell, selectedOrder.village]
                  .filter(Boolean)
                  .join(' › ') || selectedOrder.district}
              </div>
              <div className="text-[11px] text-slate-700 font-medium">
                {selectedOrder.delivery_address}
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-orange-700 pt-0.5">
                <span>{formatRWF(selectedOrder.total_amount)}</span>
                {selectedOrder.distance_km ? <span>{selectedOrder.distance_km} km</span> : null}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <a
                  href={`tel:${selectedOrder.customer_phone}`}
                  className="flex-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  <span>Call</span>
                </a>
                <a
                  href={buildGoogleMapsDirectionsUrl(selectedCoords.lat, selectedCoords.lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Directions</span>
                </a>
              </div>
            </div>
          </InfoWindow>
        )}
      </Map>
    </div>
  );
};
