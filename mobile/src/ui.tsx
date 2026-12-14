import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { jobIcon, jobTone, type Job } from './shared.ts';
import type { StreetStatus, WorkStatus } from './neighborhood.ts';
import { color, radius, tone } from './theme.ts';

type IconName = keyof typeof MaterialIcons.glyphMap;

// The web uses Material Symbols names (snake_case); map them to the RN icon set.
const alias: Record<string, IconName> = { road: 'add-road' };

export function JobIcon({ job }: { job: Job }) {
  const name = jobIcon(job);
  const t = tone[jobTone(job)];
  return (
    <View style={[styles.icon, { backgroundColor: t.tint }]}>
      <MaterialIcons name={alias[name] ?? (name.replace(/_/g, '-') as IconName)} size={20} color={t.fg} />
    </View>
  );
}

export const statusInfo: Record<StreetStatus | WorkStatus, { label: string; fg: string; tint: string }> = {
  active: { label: 'Kazı sürüyor', fg: tone.danger.text, tint: tone.danger.tint },
  planned: { label: 'Planlandı', fg: tone.warning.text, tint: tone.warning.tint },
  done: { label: 'Tamamlandı', fg: tone.success.text, tint: tone.success.tint },
  none: { label: 'Çalışma yok', fg: color.onSurfaceVariant, tint: color.surfaceVariant },
};

export function StatusPill({ status }: { status: StreetStatus | WorkStatus }) {
  const s = statusInfo[status];
  return (
    <View style={[styles.pill, { backgroundColor: s.tint }]}>
      <Text style={[styles.pillText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

export const Card = ({ children }: { children: ReactNode }) => <View style={styles.card}>{children}</View>;

export const formatDate = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

const styles = StyleSheet.create({
  icon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '600' },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.outlineVariant,
  },
});
