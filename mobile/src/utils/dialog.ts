import { Alert, Platform } from 'react-native';

export function confirmAction(params: {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(params.message)) {
      params.onConfirm();
    }
    return;
  }

  Alert.alert(params.title, params.message, [
    { text: params.cancelText, style: 'cancel' },
    {
      text: params.confirmText,
      style: params.destructive ? 'destructive' : 'default',
      onPress: params.onConfirm,
    },
  ]);
}

export function showNotice(params: {
  title: string;
  message: string;
  buttonText: string;
  onOk?: () => void;
}): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(params.message);
    params.onOk?.();
    return;
  }

  Alert.alert(params.title, params.message, [
    { text: params.buttonText, onPress: params.onOk },
  ]);
}
