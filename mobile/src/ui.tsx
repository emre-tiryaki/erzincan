import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StreetStatus, WorkStatus } from './neighborhood.ts';
import { color, radius, tone } from './theme.ts';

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

export const formatDistance = (m: number) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`;

export const formatDate = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

const styles = StyleSheet.create({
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
