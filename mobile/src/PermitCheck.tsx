import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { agencyName, type Agency } from './shared.ts';
import type { ServerData } from './neighborhood.ts';
import { checkPermit, permitExampleLocation, type LatLng, type Permit } from './permits.ts';
import { formatDate } from './ui.tsx';
import { color, radius, tone } from './theme.ts';

export function PermitResult({ permit, agencies }: { permit: Permit | null; agencies: Agency[] }) {
  if (permit) {
    const { job, end } = permit.work;
    return (
      <View style={[styles.result, { backgroundColor: tone.success.tint }]}>
        <Text style={[styles.resultText, { color: tone.success.text }]}>
          Kayıtlı: {agencyName(job, agencies)}, {job.type}, bitiş {formatDate(end)}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.result, { backgroundColor: tone.warning.tint }]}>
      <Text style={[styles.resultText, { color: tone.warning.text }]}>
        Bu konumda kayıtlı kazı yok. Ruhsatsız olabilir. 153'e bildir.
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="153'ü ara" onPress={() => Linking.openURL('tel:153')} style={styles.call}>
        <Text style={styles.callText}>153'ü ara</Text>
      </Pressable>
    </View>
  );
}

async function currentLocation(): Promise<LatLng> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('Konum izni verilmedi.');
  const { coords } = await Location.getCurrentPositionAsync();
  return [coords.latitude, coords.longitude];
}

// Citizen check: is the excavation at my location registered? Only flags; the decision stays with AYKOME.
export function PermitCheck({ data, today }: { data: ServerData; today?: Date }) {
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ permit: Permit | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const example = permitExampleLocation(data);

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      const point = demo && example ? example : await currentLocation();
      setResult({ permit: checkPermit(point, data, today) });
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'Konum alınamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" accessibilityLabel="Bu kazı kayıtlı mı?" onPress={check} disabled={busy} style={styles.button}>
        <Text style={styles.buttonText}>{busy ? 'Konum alınıyor…' : 'Bu kazı kayıtlı mı?'}</Text>
      </Pressable>
      {example && <View style={styles.demo}>
        <Text style={styles.demoText}>Kayıtlı örnek konumu kullan</Text>
        <Switch accessibilityRole="switch" value={demo} onValueChange={setDemo} />
      </View>}
      {error && <Text style={styles.demoText}>{error}</Text>}
      {result && <PermitResult permit={result.permit} agencies={data.agencies} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  button: { backgroundColor: color.accent, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  demo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  demoText: { fontSize: 12, color: color.onSurfaceVariant },
  result: { borderRadius: radius.lg, padding: 12, gap: 8 },
  resultText: { fontSize: 14, fontWeight: '600' },
  call: { alignSelf: 'flex-start', backgroundColor: tone.warning.text, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 6 },
  callText: { color: '#fff', fontWeight: '600' },
});
