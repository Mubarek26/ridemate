import { Platform, Vibration } from 'react-native';
import { usePreferencesStore } from '../store/preferencesStore';

export function triggerHaptic(kind: 'light' | 'medium' = 'light'): void {
  if (Platform.OS === 'web') {
    return;
  }
  if (!usePreferencesStore.getState().hapticsEnabled) {
    return;
  }
  try {
    Vibration.vibrate(kind === 'medium' ? 18 : 10);
  } catch {
    // Ignore unsupported vibration hardware
  }
}
