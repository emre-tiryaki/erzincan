import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { depthLabel } from './shared.ts';
import { streetStatus, type StreetWorks } from './neighborhood.ts';
import { Card, JobIcon, StatusPill, formatDate } from './ui.tsx';
import { color, tone } from './theme.ts';

export function StreetDetail({ street, onBack }: { street: StreetWorks; onBack: () => void }) {
  const status = streetStatus(street);
  const excavations = street.works.filter((w) => !w.job.finalAsphalt).length;

  return (
    <View style={styles.wrap}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Tüm sokaklar" style={styles.back} hitSlop={8}>
        <MaterialIcons name="chevron-left" size={22} color={color.accent} />
        <Text style={styles.backText}>Tüm sokaklar</Text>
      </Pressable>

      <Text style={styles.title}>{street.road.name}</Text>
      <StatusPill status={status} />

      {status === 'none' ? (
        <Card>
          <Text style={styles.body}>Bu sokakta planlı bir kazı çalışması yok.</Text>
        </Card>
      ) : (
        <>
          {street.delayedJob && street.delayDays > 0 && (
            <View style={styles.alert}>
              <MaterialIcons name="warning" size={20} color={tone.danger.fg} />
              <Text style={styles.alertText}>
                {street.delayedJob.type} işi {street.delayDays} gün gecikti. Sokağın açılma tarihi ileri kaydı.
              </Text>
            </View>
          )}

          <Card>
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Asfalt ve sokağın açılması</Text>
                <Text style={styles.statValue}>{formatDate(street.finish)}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Kazı işi</Text>
                <Text style={styles.statValue}>{excavations}</Text>
              </View>
            </View>
          </Card>

          <Text style={styles.heading}>Çalışmalar</Text>
          <Card>
            {street.works.map((w, i) => (
              <View key={w.job.id} style={[styles.work, i > 0 && styles.divider]}>
                <JobIcon job={w.job} />
                <View style={styles.workBody}>
                  <Text style={styles.workTitle}>{w.job.type}</Text>
                  <Text style={styles.sub}>
                    {w.job.agency} · {depthLabel[w.job.depth]}
                  </Text>
                  <Text style={styles.sub}>
                    {formatDate(w.start)} – {formatDate(w.end)}
                  </Text>
                </View>
                <StatusPill status={w.status} />
              </View>
            ))}
          </Card>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginLeft: -6 },
  backText: { fontSize: 15, color: color.accent },
  title: { fontSize: 24, fontWeight: '600', color: color.onSurface, letterSpacing: -0.3 },
  heading: { fontSize: 17, fontWeight: '600', color: color.onSurface, marginTop: 4 },
  body: { fontSize: 14, color: color.onSurfaceVariant },
  alert: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: tone.danger.tint,
    borderRadius: 12,
    padding: 12,
  },
  alertText: { flex: 1, fontSize: 14, color: tone.danger.text },
  stats: { flexDirection: 'row', gap: 16 },
  stat: { flex: 1, gap: 2 },
  statLabel: { fontSize: 12, color: color.onSurfaceVariant },
  statValue: { fontSize: 20, fontWeight: '600', color: color.onSurface },
  work: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.outlineVariant },
  workBody: { flex: 1, gap: 2 },
  workTitle: { fontSize: 15, fontWeight: '600', color: color.onSurface },
  sub: { fontSize: 13, color: color.onSurfaceVariant },
});
