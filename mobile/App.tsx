import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { neighborhood, streetWorks } from './src/neighborhood.ts';
import { StreetList } from './src/StreetList.tsx';
import { StreetDetail } from './src/StreetDetail.tsx';
import { StreetMap } from './src/StreetMap.tsx';
import { color } from './src/theme.ts';

const SHEET = 0.4; // bottom sheet height as a share of the screen; the map fills the rest and sits behind it

function Screen() {
  const [selected, setSelected] = useState<string | null>(null);
  const streets = useMemo(() => neighborhood(), []);
  const insets = useSafeAreaInsets();
  const sheetHeight = useWindowDimensions().height * SHEET;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <StreetMap selected={selected} onSelect={setSelected} top={insets.top} bottom={sheetHeight} />

      <View style={[styles.title, { top: insets.top + 8 }]} pointerEvents="none">
        <Text style={styles.titleText}>Mahallem</Text>
        <Text style={styles.subtitle}>Erzincan merkez</Text>
      </View>

      <View style={[styles.sheet, { height: sheetHeight }]}>
        <View style={styles.grabber} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}>
          {selected ? (
            <StreetDetail street={streetWorks(selected)} onBack={() => setSelected(null)} />
          ) : (
            <StreetList streets={streets} onSelect={setSelected} />
          )}
          <Text style={styles.note}>Kazı kararı ve izinler AYKOME'dedir. Tüm veriler sentetiktir.</Text>
        </ScrollView>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Screen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  title: {
    position: 'absolute',
    left: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  titleText: { fontSize: 18, fontWeight: '700', color: color.onSurface },
  subtitle: { fontSize: 12, color: color.onSurfaceVariant },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.bg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: color.outlineVariant, marginTop: 8 },
  content: { paddingHorizontal: 16, paddingTop: 10, gap: 12 },
  note: { fontSize: 11, color: color.onSurfaceVariant, textAlign: 'center' },
});
