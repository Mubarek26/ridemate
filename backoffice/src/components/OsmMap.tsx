import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import React, { useEffect, useRef } from 'react';
import type { HotspotPoint } from '../types/admin';

interface RouteOverlay {
  pickupLat: number;
  pickupLng: number;
  pickupLabel: string;
  destLat: number;
  destLng: number;
  destLabel: string;
}

interface OsmMapProps {
  hotspots?: HotspotPoint[];
  route?: RouteOverlay;
  heightClassName?: string;
}

const ADDIS_CENTER: [number, number] = [9.0192, 38.7525];

function createPopupContent(text: string): HTMLElement {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
}

export const OsmMap: React.FC<OsmMapProps> = ({
  hotspots,
  route,
  heightClassName = 'h-72',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) {
      return;
    }

    const map = L.map(el, {
      center: ADDIS_CENTER,
      zoom: 12,
      zoomControl: true,
    });

    const primaryTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    let switchedToFallback = false;
    primaryTiles.on('tileerror', () => {
      if (switchedToFallback) {
        return;
      }
      switchedToFallback = true;
      map.removeLayer(primaryTiles);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        subdomains: 'abcd',
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      }).addTo(map);
    });

    primaryTiles.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) {
      return;
    }

    group.clearLayers();
    const bounds: L.LatLngTuple[] = [];

    if (route) {
      const pickup: L.LatLngTuple = [route.pickupLat, route.pickupLng];
      const dest: L.LatLngTuple = [route.destLat, route.destLng];

      L.circleMarker(pickup, {
        radius: 9,
        color: '#0D6E52',
        fillColor: '#0D6E52',
        fillOpacity: 0.9,
        weight: 2,
      })
        .bindPopup(createPopupContent(`Pickup: ${route.pickupLabel}`))
        .addTo(group);

      L.circleMarker(dest, {
        radius: 9,
        color: '#D97706',
        fillColor: '#D97706',
        fillOpacity: 0.9,
        weight: 2,
      })
        .bindPopup(createPopupContent(`Drop-off: ${route.destLabel}`))
        .addTo(group);

      L.polyline([pickup, dest], {
        color: '#0D6E52',
        weight: 3,
        dashArray: '6, 6',
      }).addTo(group);

      bounds.push(pickup, dest);
    }

    if (Array.isArray(hotspots)) {
      for (const pt of hotspots) {
        if (typeof pt.lat !== 'number' || typeof pt.lng !== 'number') {
          continue;
        }
        const radius = Math.min(22, Math.max(7, 6 + pt.count * 2));
        L.circleMarker([pt.lat, pt.lng], {
          radius,
          color: '#094F3B',
          fillColor: '#0D6E52',
          fillOpacity: 0.65,
          weight: 2,
        })
          .bindPopup(createPopupContent(`${pt.label} (${pt.count} trips)`))
          .addTo(group);
        bounds.push([pt.lat, pt.lng]);
      }
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    } else {
      map.setView(ADDIS_CENTER, 12);
    }

    map.invalidateSize();
  }, [hotspots, route]);

  return (
    <div
      ref={containerRef}
      className={`relative z-0 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClassName}`}
    />
  );
};
