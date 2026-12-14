import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { streetStatus, type StreetWorks } from './neighborhood.ts';
import { StatusPill, formatDate, formatDistance } from './ui.tsx';
import { color, radius } from './theme.ts';

function summary(s: StreetWorks) {
  const active = s.works.find((w) => w.status === 'active');
  if (active) return `${active.job.type} · ${formatDate(active.end)} tarihine kadar`;
  const next = [...s.works, ...s.later].find((w) => w.status === 'planned');
  if (next) return `${formatDate(next.start)} tarihinde başlıyor`;
  return `${formatDate(s.finish)} tarihinde bitti`;
}

export function StreetList({ streets, onSelect }: { streets: StreetWorks[]; onSelect: (id: string) => void }) {
  return (
    <View style={styles.list}>
      <Text style={styles.heading}>Mahallendeki çalışmalar</Text>
      {streets.length === 0 && <Text style={styles.sub}>Kayıtlı kazı çalışması yok.</Text>}
      <ScrollView testID="street-list" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {streets.map((s) => (
          <Pressable
            key={s.road.id}
            accessibilityRole="button"
            onPress={() => onSelect(s.road.id)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowBody}>
              <Text style={styles.name}>{s.road.name}</Text>
              <Text style={styles.sub}>{summary(s)}</Text>
              <View style={styles.pills}>
                <StatusPill status={streetStatus(s)} />
                {s.delayDays > 0 && <Text style={styles.delay}>+{s.delayDays} gün gecikme</Text>}
                {s.distance !== undefined && Number.isFinite(s.distance) && <Text style={styles.sub}>{formatDistance(s.distance)}</Text>}
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={22} color={color.muted} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  heading: { fontSize: 17, fontWeight: '600', color: color.onSurface },
  cards: { gap: 8 },
  row: {
    width: 260,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.outlineVariant,
  },
  pressed: { opacity: 0.6 },
  rowBody: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: '600', color: color.onSurface },
  sub: { fontSize: 13, color: color.onSurfaceVariant },
  pills: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  delay: { fontSize: 12, fontWeight: '600', color: '#930005' },
});
