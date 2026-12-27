// apps/mobile/src/components/FloorMiniMap.tsx
//
// A tiny picture of one factory floor for the technician, so the broken machine is
// easy to find: a grid of seats (rows A, B, C ... and places 1, 2, 3 ...) where all
// the machines are plain cream and only the machine of this job glows red with its
// seat name on it. The size of the floor comes from list_floor_seats, so it matches
// the manager's map; a place with no machine stays empty. If the machine has no seat,
// nothing is drawn. Until the seats arrive, a plain block is drawn.
// Owned by Rubaiya.

import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { floorGrid } from '@garmentpulse/shared';
import { api } from '../backend/supabase';
import { useLanguage } from '../language/LanguageContext';
import { localizeDigits } from '../language/format';
import { MAP_TEXT } from '../language/screenText';
import { COLORS as C, MAP_COLORS } from '../theme';

type Props = {
  floor?: number | null;
  /** The seat, a row letter and a place number, like "B3". */
  seat?: string | null;
};

export function FloorMiniMap({ floor, seat }: Props) {
  const { language } = useLanguage();
  const [seats, setSeats] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setSeats([]);
    if (floor == null) return;
    api
      .listFloorSeats(floor)
      .then((found) => {
        if (!cancelled) setSeats(found);
      })
      .catch(() => {
        // no internet: keep the plain block
      });
    return () => {
      cancelled = true;
    };
  }, [floor]);

  if (!seat || !/^[A-Z]\d{1,2}$/.test(seat)) return null;

  const { rows, places, taken } = floorGrid(seats, seat);
  // Many places make narrow boxes: smaller gaps and letters keep them readable.
  const tight = places > 8;

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`${MAP_TEXT.floor[language]} ${floor ?? ''}, ${seat}`}
    >
      {floor != null && (
        <Text style={styles.title}>
          {MAP_TEXT.floor[language]} {localizeDigits(String(floor), language)}
        </Text>
      )}
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={[styles.row, tight && styles.rowTight]}>
          <Text style={styles.rowLetter}>{String.fromCharCode(65 + row)}</Text>
          {Array.from({ length: places }, (_, index) => {
            const name = `${String.fromCharCode(65 + row)}${index + 1}`;
            const here = name === seat;
            return (
              <View
                key={index}
                style={[styles.seat, here && styles.seatHere, !taken.has(name) && styles.seatEmpty]}
              >
                {here && places <= 12 && (
                  <Text style={[styles.seatName, tight && styles.seatNameTight]} numberOfLines={1}>
                    {localizeDigits(seat, language)}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14, gap: 6 },
  title: { color: C.softText, fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTight: { gap: 3 },
  rowLetter: { width: 14, color: C.softText, fontSize: 12, fontWeight: '700' },
  seat: {
    flex: 1,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: MAP_COLORS.ok.border,
    backgroundColor: MAP_COLORS.ok.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatHere: {
    backgroundColor: '#C23B2E',
    borderColor: '#8F2A20',
    shadowColor: '#E0483A',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  seatName: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  seatNameTight: { fontSize: 9 },
  seatEmpty: { opacity: 0 },
});
