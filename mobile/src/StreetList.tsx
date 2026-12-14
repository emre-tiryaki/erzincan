import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { streetStatus, type StreetWorks } from './neighborhood.ts';
import { StatusPill, formatDate } from './ui.tsx';
import { color, radius } from './theme.ts';

function summary(s: StreetWorks) {
  const active = s.works.find((w) => w.status === 'active');
  if (active) return `${active.job.type} · ${formatDate(active.end)} tarihine kadar`;
  const next = s.works.find((w) => w.status === 'planned');
  if (next) return `${formatDate(next.start)} tarihinde başlıyor`;
  return `${formatDate(s.finish)} tarihinde bitti`;
}

export function StreetList({ streets, onSelect }: { streets: StreetWorks[]; onSelect: (id: string) => void }) {
  const cardWidth = useWindowDimensions().width * 0.72; // next card peeks in, so the row reads as scrollable
  return (
    <View style={styles.list}>
      <Text style={styles.heading}>Mahallendeki çalışmalar</Text>
      <ScrollView
        testID="street-list"
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + GAP}
        decelerationRate="fast"
        style={styles.scroller}
        contentContainerStyle={styles.track}
      >
        {streets.map((s) => (
          <Pressable
            key={s.road.id}
            onPress={() => onSelect(s.road.id)}
            style={({ pressed }) => [styles.card, { width: cardWidth }, pressed && styles.pressed]}
          >
            <Text style={styles.name}>{s.road.name}</Text>
            <Text style={styles.sub}>{summary(s)}</Text>
            <View style={styles.pills}>
              <StatusPill status={streetStatus(s)} />
              {s.delayDays > 0 && <Text style={styles.delay}>+{s.delayDays} gün gecikme</Text>}
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const GAP = 10;
const EDGE = 16; // the sheet's side padding: the row bleeds to the screen edges

const styles = StyleSheet.create({
  list: { gap: 8 },
  heading: { fontSize: 17, fontWeight: '600', color: color.onSurface, textAlign: 'center' },
  scroller: { marginHorizontal: -EDGE },
  track: { paddingHorizontal: EDGE, gap: GAP },
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.outlineVariant,
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.97 }] },
  name: { fontSize: 15, fontWeight: '600', color: color.onSurface, textAlign: 'center' },
  sub: { fontSize: 13, color: color.onSurfaceVariant, textAlign: 'center' },
  pills: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  delay: { fontSize: 12, fontWeight: '600', color: '#930005' },
});
