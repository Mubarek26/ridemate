import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import {
  buildOsmLeafletHtml,
  DEFAULT_OSM_TILE_URL,
  OsmMapViewProps,
} from './OsmMapView.types';

export type { OsmMapMarker, OsmMapViewProps } from './OsmMapView.types';

export function OsmMapView({
  centerLat,
  centerLng,
  zoom = 14,
  interactivePin = false,
  markers = [],
  onPinMove,
  onMarkerPress,
}: OsmMapViewProps) {
  const webViewRef = useRef<WebView>(null);
  const tileUrl = process.env.EXPO_PUBLIC_OSM_TILE_URL || DEFAULT_OSM_TILE_URL;

  const html = useMemo(
    () =>
      buildOsmLeafletHtml({
        centerLat,
        centerLng,
        zoom,
        interactivePin,
        markers,
        tileUrl,
        isWeb: false,
      }),
    // Intentionally omit dynamic center/markers so WebView is not reloaded on every state change
    [interactivePin, tileUrl],
  );

  useEffect(() => {
    webViewRef.current?.injectJavaScript(
      `window.setMapCenter && window.setMapCenter(${centerLat}, ${centerLng}); true;`,
    );
  }, [centerLat, centerLng]);

  useEffect(() => {
    if (!interactivePin) {
      const serialized = JSON.stringify(markers);
      webViewRef.current?.injectJavaScript(
        `window.setTripMarkers && window.setTripMarkers(${serialized}); true;`,
      );
    }
  }, [interactivePin, markers]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as
        | { type: 'pin_moved'; lat: number; lng: number }
        | { type: 'marker_press'; id: string };

      if (data.type === 'pin_moved' && onPinMove) {
        onPinMove({ lat: data.lat, lng: data.lng });
      } else if (data.type === 'marker_press' && onMarkerPress) {
        onMarkerPress(data.id);
      }
    } catch {
      // Ignore malformed messages
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#EEF2F0',
  },
});
