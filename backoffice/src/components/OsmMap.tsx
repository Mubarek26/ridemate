import React, { useMemo } from 'react';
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

export const OsmMap: React.FC<OsmMapProps> = ({
  hotspots,
  route,
  heightClassName = 'h-72',
}) => {
  const htmlDoc = useMemo(() => {
    const payload = JSON.stringify({
      hotspots: hotspots ?? [],
      route: route ?? null,
    });

    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; }
      body { font-family: system-ui, -apple-system, sans-serif; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      (function () {
        var data = ${payload};
        var map = L.map('map').setView([9.0192, 38.7525], 12);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        var bounds = [];

        if (data.route) {
          var p = [data.route.pickupLat, data.route.pickupLng];
          var d = [data.route.destLat, data.route.destLng];
          var pm = L.circleMarker(p, {
            radius: 9,
            color: '#0D6E52',
            fillColor: '#0D6E52',
            fillOpacity: 0.9,
            weight: 2
          }).addTo(map);
          pm.bindPopup(document.createTextNode('Pickup: ' + data.route.pickupLabel));

          var dm = L.circleMarker(d, {
            radius: 9,
            color: '#D97706',
            fillColor: '#D97706',
            fillOpacity: 0.9,
            weight: 2
          }).addTo(map);
          dm.bindPopup(document.createTextNode('Drop-off: ' + data.route.destLabel));

          L.polyline([p, d], { color: '#0D6E52', weight: 3, dashArray: '6, 6' }).addTo(map);
          bounds.push(p, d);
        }

        if (Array.isArray(data.hotspots)) {
          data.hotspots.forEach(function (pt) {
            if (typeof pt.lat !== 'number' || typeof pt.lng !== 'number') return;
            var radius = Math.min(22, Math.max(7, 6 + pt.count * 2));
            var marker = L.circleMarker([pt.lat, pt.lng], {
              radius: radius,
              color: '#094F3B',
              fillColor: '#0D6E52',
              fillOpacity: 0.65,
              weight: 2
            }).addTo(map);
            marker.bindPopup(document.createTextNode(pt.label + ' (' + pt.count + ' trips)'));
            bounds.push([pt.lat, pt.lng]);
          });
        }

        if (bounds.length > 0) {
          map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
        }
      })();
    </script>
  </body>
</html>`;
  }, [hotspots, route]);

  return (
    <iframe
      title="OpenStreetMap view"
      srcDoc={htmlDoc}
      className={`w-full rounded-xl border border-slate-200 bg-slate-100 ${heightClassName}`}
      sandbox="allow-scripts"
    />
  );
};
