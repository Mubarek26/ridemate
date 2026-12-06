export interface OsmMapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  description?: string;
}

export interface OsmMapViewProps {
  centerLat: number;
  centerLng: number;
  zoom?: number;
  interactivePin?: boolean;
  markers?: OsmMapMarker[];
  onPinMove?: (coords: { lat: number; lng: number }) => void;
  onMarkerPress?: (markerId: string) => void;
}

export const DEFAULT_OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export function buildOsmLeafletHtml(params: {
  centerLat: number;
  centerLng: number;
  zoom: number;
  interactivePin: boolean;
  markers: OsmMapMarker[];
  tileUrl: string;
  isWeb: boolean;
}): string {
  const safeTileUrl = JSON.stringify(params.tileUrl);
  const initialMarkers = JSON.stringify(params.markers);

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #eef2f0; }
    .popup-btn {
      margin-top: 6px;
      padding: 6px 10px;
      background: #0D6E52;
      color: #fff;
      border: none;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
      width: 100%;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map').setView([${params.centerLat}, ${params.centerLng}], ${params.zoom});
    L.tileLayer(${safeTileUrl}, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    var interactivePin = ${params.interactivePin ? 'true' : 'false'};
    var isWeb = ${params.isWeb ? 'true' : 'false'};
    var singleMarker = null;
    var markerLayer = L.layerGroup().addTo(map);

    function postMsg(payload) {
      if (isWeb && window.parent) {
        window.parent.postMessage(JSON.stringify(payload), '*');
      } else if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }

    if (interactivePin) {
      singleMarker = L.marker([${params.centerLat}, ${params.centerLng}], { draggable: true }).addTo(map);
      singleMarker.on('dragend', function(e) {
        var pos = e.target.getLatLng();
        postMsg({ type: 'pin_moved', lat: pos.lat, lng: pos.lng });
      });
      map.on('click', function(e) {
        singleMarker.setLatLng(e.latlng);
        postMsg({ type: 'pin_moved', lat: e.latlng.lat, lng: e.latlng.lng });
      });
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    window.setMapCenter = function(lat, lng) {
      map.setView([lat, lng], map.getZoom());
      if (singleMarker) {
        singleMarker.setLatLng([lat, lng]);
      }
    };

    window.setTripMarkers = function(list) {
      markerLayer.clearLayers();
      list.forEach(function(item) {
        var m = L.marker([item.lat, item.lng]).addTo(markerLayer);
        var htmlContent = '<strong>' + escapeHtml(item.title) + '</strong>';
        if (item.description) {
          htmlContent += '<br/><span>' + escapeHtml(item.description) + '</span>';
        }
        htmlContent += '<br/><button class="popup-btn" onclick="window.selectTrip(\\'' + escapeHtml(item.id) + '\\')">View Trip</button>';
        m.bindPopup(htmlContent);
      });
    };

    window.selectTrip = function(id) {
      postMsg({ type: 'marker_press', id: id });
    };

    window.addEventListener('message', function(event) {
      try {
        var cmd = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (cmd && cmd.type === 'set_center') {
          window.setMapCenter(cmd.lat, cmd.lng);
        } else if (cmd && cmd.type === 'set_markers') {
          window.setTripMarkers(cmd.markers || []);
        }
      } catch (err) {}
    });

    if (!interactivePin) {
      window.setTripMarkers(${initialMarkers});
    }
  </script>
</body>
</html>`;
}
