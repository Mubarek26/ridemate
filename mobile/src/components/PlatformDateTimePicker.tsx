import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import { Platform } from 'react-native';

export interface PlatformDateTimePickerProps {
  value: Date;
  mode: 'date' | 'time';
  minimumDate?: Date;
  onChange: (selected?: Date) => void;
  onClose: () => void;
}

export function PlatformDateTimePicker({
  value,
  mode,
  minimumDate,
  onChange,
  onClose,
}: PlatformDateTimePickerProps) {
  return (
    <DateTimePicker
      value={value}
      mode={mode}
      minimumDate={minimumDate}
      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      onChange={(_e, selected) => {
        onClose();
        onChange(selected);
      }}
    />
  );
}
