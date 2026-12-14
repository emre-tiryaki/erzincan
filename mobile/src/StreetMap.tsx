import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';
import type { LatLng } from './shared.ts';
import { streetStatus, streetWorks, type ServerData } from './neighborhood.ts';
import { statusInfo } from './ui.tsx';
import { color } from './theme.ts';

const toCoords = (line: LatLng[]) => line.map(([latitude, longitude]) => ({ latitude, longitude }));

// Opening view: Erzincan city centre. The map then fits the streets the database has.
const region = { latitude: 39.746, longitude: 39.492, latitudeDelta: 0.04, longitudeDelta: 0.04 };

const statusColor = { active: '#df342a', planned: color.planned, done: '#24883d', none: color.muted };

// What the street colours on the map mean.
export function MapLegend() {
  return (
    <View style={styles.legend}>
      {(['active', 'planned', 'done', 'none'] as const).map((s) => (
        <View key={s} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: statusColor[s] }]} />
          <Text style={styles.legendText}>{statusInfo[s].label}</Text>
        </View>
      ))}
    </View>
  );
}

type Props = {
  data: ServerData | null; // null while loading: no streets yet
  selected: string | null;
  onSelect: (id: string) => void;
  top: number; // safe area above the map content
  bottom: number; // height of the sheet that covers the map's lower part
};

export function StreetMap({ data, selected, onSelect, top, bottom }: Props) {
  const map = useRef<MapView>(null);
  const streets = data?.streets ?? [];

  // Fit the selected street (or all streets) into the part of the map the sheet and title leave visible.
  const fit = () => {
    const road = streets.find((s) => s.id === selected);
    const coords = (road ? [road] : streets).flatMap((s) => s.lines.flatMap(toCoords));
    if (coords.length === 0) return;
    map.current?.fitToCoordinates(coords, {
      edgePadding: { top: top + 80, right: 40, bottom: bottom + 40, left: 40 },
      animated: true,
    });
  };
  // Refit on selection and layout changes, but only on the first data load: a refresh keeps the user's view.
  const hasData = data !== null;
  useEffect(fit, [selected, top, bottom, hasData]);

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      onMapReady={fit}
      accessibilityLabel="Erzincan sokak haritası">
      {streets.flatMap((r) => {
        const isSelected = r.id === selected;
        const status = data ? streetStatus(streetWorks(r.id, data)) : 'none';
        const stroke = isSelected ? color.accent : statusColor[status];
        return r.lines.map((line, i) => (
          <Polyline
            key={`${r.id}-${i}${isSelected ? '-sel' : ''}`}
            coordinates={toCoords(line)}
            strokeColor={stroke}
            strokeWidth={isSelected ? 7 : 5}
            lineCap="round"
            tappable
            onPress={() => onSelect(r.id)}
            zIndex={isSelected ? 2 : 1}
          />
        ));
      })}
    </MapView>
  );
}

const styles = StyleSheet.create({
  legend: { gap: 2, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: color.onSurfaceVariant },
});
