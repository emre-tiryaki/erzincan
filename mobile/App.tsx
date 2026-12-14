import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { neighborhood, streetWorks } from './src/neighborhood.ts';
import { StreetList } from './src/StreetList.tsx';
import { StreetDetail } from './src/StreetDetail.tsx';
import { StreetMap } from './src/StreetMap.tsx';
import { color, radius } from './src/theme.ts';

export default function App() {
  const [selected, setSelected] = useState<string | null>(null);
  const streets = useMemo(() => neighborhood(), []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.title}>Mahallem</Text>
          <Text style={styles.subtitle}>Erzincan merkez · sokağındaki kazı çalışmaları</Text>
        </View>
        <View style={styles.mapWrap}>
          <StreetMap selected={selected} onSelect={setSelected} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {selected ? (
            <StreetDetail street={streetWorks(selected)} onBack={() => setSelected(null)} />
          ) : (
            <StreetList streets={streets} onSelect={setSelected} />
          )}
          <Text style={styles.note}>
            Tarihler planlanan tarihlerdir. Kazı kararı ve izinler AYKOME'dedir. Tüm veriler sentetiktir.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: color.onSurface, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, color: color.onSurfaceVariant, marginTop: 2 },
  mapWrap: { height: 280, marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden' },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  note: { fontSize: 12, color: color.onSurfaceVariant, textAlign: 'center' },
});
