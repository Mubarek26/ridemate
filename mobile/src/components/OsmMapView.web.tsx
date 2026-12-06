import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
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
        isWeb: true,
      }),
    [interactivePin, tileUrl],
  );

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ type: 'set_center', lat: centerLat, lng: centerLng }),
      '*',
    );
  }, [centerLat, centerLng]);

  useEffect(() => {
    if (!interactivePin) {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ type: 'set_markers', markers }),
        '*',
      );
    }
  }, [interactivePin, markers]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') {
        return;
      }
      try {
        const data = JSON.parse(event.data) as
          | { type: 'pin_moved'; lat: number; lng: number }
          | { type: 'marker_press'; id: string };

        if (data.type === 'pin_moved' && onPinMove) {
          onPinMove({ lat: data.lat, lng: data.lng });
        } else if (data.type === 'marker_press' && onMarkerPress) {
          onMarkerPress(data.id);
        }
      } catch {
        // Ignore unrelated window messages
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onPinMove, onMarkerPress]);

  return (
    <View style={styles.container}>
      <iframe
        ref={iframeRef}
        title="OpenStreetMap"
        srcDoc={html}
        style={{ width: '100%', height: '100%', border: 'none' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
});
