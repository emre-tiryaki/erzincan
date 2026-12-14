import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { agencyName, type Agency } from './shared.ts';
import { streetStatus, type StreetWorks } from './neighborhood.ts';
import { Gantt } from './Gantt.tsx';
import { Card, StatusPill, formatDate } from './ui.tsx';
import { color, tone } from './theme.ts';

export function StreetDetail({ street, agencies, onBack }: { street: StreetWorks; agencies: Agency[]; onBack: () => void }) {
  const status = streetStatus(street);
  const active = street.works.find((w) => w.status === 'active');

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Tüm sokaklar" hitSlop={10}>
          <MaterialIcons name="chevron-left" size={26} color={color.accent} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {street.road.name}
        </Text>
        <StatusPill status={status} />
      </View>

      {status === 'none' ? (
        <Text style={styles.body}>Bu sokakta planlı bir kazı çalışması yok.</Text>
      ) : (
        <>
          {street.delayedJob && street.delayDays > 0 && (
            <View style={styles.alert}>
              <MaterialIcons name="warning" size={16} color={tone.danger.fg} />
              <Text style={styles.alertText}>
                {street.delayedJob.type} işi {street.delayDays} gün gecikti.
              </Text>
            </View>
          )}
          {street.daysToWinterBan !== undefined && (
            <View style={styles.alert}>
              <MaterialIcons name="ac-unit" size={16} color={tone.danger.fg} />
              <Text style={styles.alertText}>
                {street.daysToWinterBan} gün daha gecikirse kazı yasağına girer, bitiş bahara kalır.
              </Text>
            </View>
          )}
          <Text style={styles.body}>
            {active ? `Şu an: ${active.job.type} (${agencyName(active.job, agencies)}). ` : ''}
            {street.works.length > 0 && (
              <>
                Asfalt ve sokağın açılması: <Text style={styles.strong}>{formatDate(street.finish)}</Text>
              </>
            )}
          </Text>
          {street.later.map((w) => (
            <Text key={w.job.id} style={styles.body}>
              Ayrıca: {w.job.type}, {formatDate(w.start)}
            </Text>
          ))}
          {street.works.length > 0 && (
            <Card>
              <Gantt street={street} />
            </Card>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -6 },
  title: { flex: 1, fontSize: 18, fontWeight: '600', color: color.onSurface },
  body: { fontSize: 13, color: color.onSurfaceVariant },
  strong: { fontWeight: '600', color: color.onSurface },
  alert: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: tone.danger.tint,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  alertText: { flex: 1, fontSize: 13, color: tone.danger.text },
});
