import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';
import { streetStatus, streetWorks, type ServerData } from './neighborhood.ts';
import { color } from './theme.ts';

const toCoords = (line: [number, number][]) => line.map(([latitude, longitude]) => ({ latitude, longitude }));
const region = {
  latitude: 39.74,
  longitude: 39.49,
  latitudeDelta: 0.44,
  longitudeDelta: 0.76,
};

const statusColor = { active: '#df342a', planned: color.planned, done: '#24883d', none: color.muted };

type Props = {
  data: ServerData | null; // null while loading: streets are drawn grey
  selected: string | null;
  onSelect: (id: string) => void;
  top: number; // safe area above the map content
  bottom: number; // height of the sheet that covers the map's lower part
};

export function StreetMap({ data, selected, onSelect, top, bottom }: Props) {
  const map = useRef<MapView>(null);
  const roads = data?.roads ?? [];

  // Fit the selected street (or all streets) into the part of the map the sheet and title leave visible.
  const fit = () => {
    const road = roads.find((item) => item.id === selected);
    const points = road ? road.lines.flatMap(toCoords) : roads.flatMap((item) => item.lines.flatMap(toCoords));
    if (!points.length) return;
    map.current?.fitToCoordinates(points, {
      edgePadding: { top: top + 80, right: 40, bottom: bottom + 40, left: 40 },
      animated: true,
    });
  };
  useEffect(fit, [data, selected, top, bottom]);

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      onMapReady={fit}
      accessibilityLabel="Erzincan sokak haritası">
      {roads.flatMap((r) => {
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
