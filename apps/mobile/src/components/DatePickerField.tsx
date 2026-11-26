import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Modal,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

function parseIsoDate(iso?: string): Date {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  return new Date();
}

export function toIsoDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatReadableDate(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  try {
    const d = parseIsoDate(iso);
    return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return iso;
  }
}

interface DatePickerFieldProps {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  disabled?: boolean;
  allowClear?: boolean;
}

/**
 * Corporate cross-platform Date Picker wrapping @react-native-community/datetimepicker.
 * Renders readable date format and opens native Android Calendar / iOS Wheel Modal.
 */
export function DatePickerField({
  value,
  onChange,
  placeholder = 'Select date',
  minimumDate,
  maximumDate,
  disabled = false,
  allowClear = true,
}: DatePickerFieldProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [iosDraft, setIosDraft] = useState<Date>(() => parseIsoDate(value));

  const openPicker = () => {
    if (disabled) return;
    setIosDraft(parseIsoDate(value));
    setShowPicker(true);
  };

  const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
    setShowPicker(false);
    if (event.type === 'set' && selected) {
      onChange(toIsoDateString(selected));
    }
  };

  const readable = formatReadableDate(value);

  return (
    <>
      <TouchableOpacity
        style={[styles.fieldBox, disabled && { opacity: 0.6 }]}
        onPress={openPicker}
        activeOpacity={0.8}
        disabled={disabled}
      >
        <Ionicons name="calendar-outline" size={18} color={readable ? '#38BDF8' : '#64748B'} />
        <Text style={[styles.valueText, !readable && styles.placeholderText]} numberOfLines={1}>
          {readable || placeholder}
        </Text>
        {readable && allowClear && !disabled ? (
          <TouchableOpacity
            onPress={() => onChange('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={18} color="#64748B" />
          </TouchableOpacity>
        ) : (
          <Ionicons name="chevron-down" size={16} color="#64748B" />
        )}
      </TouchableOpacity>

      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={parseIsoDate(value)}
          mode="date"
          display="calendar"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleAndroidChange}
        />
      ) : null}

      {showPicker && Platform.OS === 'ios' ? (
        <Modal transparent animationType="fade" visible={showPicker}>
          <View style={styles.iosBackdrop}>
            <View style={styles.iosSheet}>
              <View style={styles.iosToolbar}>
                <TouchableOpacity onPress={() => setShowPicker(false)}>
                  <Text style={styles.iosCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.iosTitle}>Select Date</Text>
                <TouchableOpacity
                  onPress={() => {
                    onChange(toIsoDateString(iosDraft));
                    setShowPicker(false);
                  }}
                >
                  <Text style={styles.iosDone}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={iosDraft}
                mode="date"
                display="spinner"
                themeVariant="dark"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(_e, d) => {
                  if (d) setIosDraft(d);
                }}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

interface TimePickerFieldProps {
  hour: number;
  minute: number;
  onChange: (hour: number, minute: number) => void;
  disabled?: boolean;
}

export function TimePickerField({ hour, minute, onChange, disabled = false }: TimePickerFieldProps) {
  const [showPicker, setShowPicker] = useState(false);

  const buildTimeDate = () => {
    const d = new Date();
    d.setHours(hour, minute, 0, 0);
    return d;
  };
  const [iosDraft, setIosDraft] = useState<Date>(buildTimeDate);

  const formatted = (() => {
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
  })();

  return (
    <>
      <TouchableOpacity
        style={[styles.fieldBox, disabled && { opacity: 0.6 }]}
        onPress={() => {
          if (disabled) return;
          setIosDraft(buildTimeDate());
          setShowPicker(true);
        }}
        activeOpacity={0.8}
        disabled={disabled}
      >
        <Ionicons name="time-outline" size={18} color="#38BDF8" />
        <Text style={styles.valueText}>{formatted}</Text>
        <Ionicons name="chevron-down" size={16} color="#64748B" />
      </TouchableOpacity>

      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={buildTimeDate()}
          mode="time"
          display="clock"
          onChange={(e, d) => {
            setShowPicker(false);
            if (e.type === 'set' && d) {
              onChange(d.getHours(), d.getMinutes());
            }
          }}
        />
      ) : null}

      {showPicker && Platform.OS === 'ios' ? (
        <Modal transparent animationType="fade" visible={showPicker}>
          <View style={styles.iosBackdrop}>
            <View style={styles.iosSheet}>
              <View style={styles.iosToolbar}>
                <TouchableOpacity onPress={() => setShowPicker(false)}>
                  <Text style={styles.iosCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.iosTitle}>Alert Time</Text>
                <TouchableOpacity
                  onPress={() => {
                    onChange(iosDraft.getHours(), iosDraft.getMinutes());
                    setShowPicker(false);
                  }}
                >
                  <Text style={styles.iosDone}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={iosDraft}
                mode="time"
                display="spinner"
                themeVariant="dark"
                onChange={(_e, d) => {
                  if (d) setIosDraft(d);
                }}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#070F1E',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
  },
  valueText: {
    flex: 1,
    color: '#F1F5F9',
    fontSize: 14,
    fontWeight: '600',
  },
  placeholderText: {
    color: '#64748B',
    fontWeight: '500',
  },
  iosBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.78)',
    justifyContent: 'flex-end',
  },
  iosSheet: {
    backgroundColor: '#0B162C',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: '#1E3A5F',
    paddingBottom: 24,
  },
  iosToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#172A4A',
  },
  iosCancel: { color: '#94A3B8', fontSize: 15, fontWeight: '600' },
  iosTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  iosDone: { color: '#38BDF8', fontSize: 15, fontWeight: '700' },
});
