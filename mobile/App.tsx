import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiBase } from './src/api-base.ts';
import { fetchOptions, fetchPermitAreas, fetchPlan, fetchRoad, fetchStreetPlans } from './src/shared.ts';
import { neighborhood, streetWorks, type ServerData } from './src/neighborhood.ts';
import { StreetList } from './src/StreetList.tsx';
import { StreetDetail } from './src/StreetDetail.tsx';
import { StreetMap } from './src/StreetMap.tsx';
import { PermitCheck } from './src/PermitCheck.tsx';
import { color } from './src/theme.ts';

const SHEET = 0.4; // bottom sheet height as a share of the screen; the map fills the rest and sits behind it

// Loads GET /plan and GET /options; pull to refresh picks up a delay reported on the web panel.
function useServerData() {
  const [data, setData] = useState<ServerData | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [summaries, permitAreas] = await Promise.all([fetchStreetPlans(), fetchPermitAreas()]);
      const records = await Promise.all(summaries.map(async ({ id }) => {
        const [road, data, { delay }] = await Promise.all([fetchRoad(id), fetchPlan(id), fetchOptions(id)]);
        return road ? { road, data, delay } : null;
      }));
      const plans = records.filter((entry) => entry !== null);
      setData({ roads: plans.map(({ road }) => road), plans, permitAreas, agencies: plans[0]?.data.agencies ?? [] });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, load };
}

function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.offline}>
      <Text style={styles.offlineText}>Sunucuya ulaşılamadı ({apiBase}). Backend çalışıyor mu?</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
        <Text style={styles.retryText}>Tekrar dene</Text>
      </Pressable>
    </View>
  );
}

function Screen() {
  const [selected, setSelected] = useState<string | null>(null);
  const { data, error, loading, load } = useServerData();
  const streets = useMemo(() => (data ? neighborhood(data) : []), [data]);
  const insets = useSafeAreaInsets();
  const sheetHeight = useWindowDimensions().height * SHEET;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <StreetMap data={data} selected={selected} onSelect={setSelected} top={insets.top} bottom={sheetHeight} />

      <View style={[styles.title, { top: insets.top + 8 }]} pointerEvents="none">
        <Text style={styles.titleText}>Mahallem</Text>
        <Text style={styles.subtitle}>Erzincan merkez</Text>
      </View>

      <View style={[styles.sheet, { height: sheetHeight }]}>
        <View style={styles.grabber} />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}
          refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={load} />}
        >
          {!data ? (
            error ? <Offline onRetry={load} /> : <Text style={styles.loading}>Yükleniyor…</Text>
          ) : selected && data.roads.some((road) => road.id === selected) ? (
            <StreetDetail street={streetWorks(selected, data)} agencies={data.agencies} onBack={() => setSelected(null)} />
          ) : (
            <>
              <PermitCheck data={data} />
              <StreetList streets={streets} onSelect={setSelected} />
            </>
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
  loading: { fontSize: 14, color: color.onSurfaceVariant, textAlign: 'center', paddingVertical: 24 },
  offline: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  offlineText: { fontSize: 14, color: color.onSurfaceVariant, textAlign: 'center' },
  retry: { backgroundColor: color.accent, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 },
  retryText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  note: { fontSize: 11, color: color.onSurfaceVariant, textAlign: 'center' },
});
