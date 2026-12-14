import { StyleSheet, Text, View } from 'react-native';
import { jobTone } from './shared.ts';
import type { StreetWorks } from './neighborhood.ts';
import { formatDate } from './ui.tsx';
import { color, tone } from './theme.ts';

const DAY = 86_400_000;
const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
const pct = (n: number, span: number) => `${(n / span) * 100}%` as const;
const short = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

// Same idea as the web Gantt (frontend/src/components/Gantt.tsx), sized for a phone: one row per work,
// bars placed by day, finished works faded, a dashed line for today.
export function Gantt({ street, today = new Date() }: { street: StreetWorks; today?: Date }) {
  const first = street.works[0].start;
  const span = daysBetween(first, street.finish) + 1;
  const todayDay = daysBetween(first, new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const showToday = todayDay >= 0 && todayDay < span;

  return (
    <View accessibilityLabel="Çalışma takvimi">
      <View style={styles.row}>
        <View style={styles.label} />
        <View style={[styles.track, styles.axis]}>
          <Text style={styles.axisText}>{short(first)}</Text>
          <Text style={styles.axisText}>{short(street.finish)}</Text>
        </View>
      </View>

      <View>
        {showToday && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.row]}>
            <View style={styles.label} />
            <View style={styles.track}>
              <View style={[styles.today, { left: pct(todayDay + 0.5, span) }]} />
            </View>
          </View>
        )}
        {street.works.map((w) => {
          const t = tone[jobTone(w.job)];
          const start = daysBetween(first, w.start);
          const length = daysBetween(w.start, w.end) + 1;
          return (
            <View key={w.job.id} style={[styles.row, styles.workRow]}>
              <Text style={styles.label} numberOfLines={1}>
                {w.job.type}
              </Text>
              <View style={styles.track}>
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel={`${w.job.type}: ${formatDate(w.start)} – ${formatDate(w.end)}`}
                  style={[
                    styles.bar,
                    { left: pct(start, span), width: pct(length, span), backgroundColor: t.fg },
                    w.status === 'done' && styles.done,
                    w.status === 'active' && styles.active,
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>

      {showToday && (
        <View style={styles.row}>
          <View style={styles.label} />
          <View style={styles.track}>
            <Text style={[styles.todayText, { left: pct(todayDay + 0.5, span) }]}>Bugün</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  workRow: { height: 30 },
  label: { width: 118, paddingRight: 8, fontSize: 12, color: color.onSurface },
  track: { flex: 1, alignSelf: 'stretch', justifyContent: 'center' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 4 },
  axisText: { fontSize: 11, color: color.onSurfaceVariant },
  bar: { position: 'absolute', height: 14, borderRadius: 4 },
  done: { opacity: 0.35 },
  active: { height: 18, borderRadius: 5 },
  today: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 1.5, borderStyle: 'dashed', borderColor: tone.danger.fg },
  todayText: { position: 'absolute', top: 2, width: 40, marginLeft: -20, textAlign: 'center', fontSize: 11, fontWeight: '600', color: tone.danger.fg },
});
