import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PlatformDateTimePickerProps } from './PlatformDateTimePicker';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function PlatformDateTimePicker({
  value,
  mode,
  onChange,
  onClose,
}: PlatformDateTimePickerProps) {
  const dateStr = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  const timeStr = `${pad(value.getHours())}:${pad(value.getMinutes())}`;

  return (
    <View style={styles.row}>
      <input
        type={mode}
        value={mode === 'date' ? dateStr : timeStr}
        onChange={(e) => {
          const val = e.target.value;
          if (!val) {
            return;
          }
          const updated = new Date(value);
          if (mode === 'date') {
            const [y, m, d] = val.split('-').map(Number);
            if (y && m && d) {
              updated.setFullYear(y, m - 1, d);
              onChange(updated);
            }
          } else {
            const [hh, mm] = val.split(':').map(Number);
            if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
              updated.setHours(hh, mm, 0, 0);
              onChange(updated);
            }
          }
          onClose();
        }}
        style={{
          padding: 10,
          borderRadius: 8,
          border: '1px solid #D1D5DB',
          fontSize: 15,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginVertical: 8,
  },
});
