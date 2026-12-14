import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { apiBase } from './src/api-base.ts';
import { fetchOptions, fetchPlan } from './src/shared.ts';
import { neighborhood, streetWorks, type ServerData } from './src/neighborhood.ts';
import { StreetList } from './src/StreetList.tsx';
import { StreetDetail } from './src/StreetDetail.tsx';
import { MapLegend, StreetMap } from './src/StreetMap.tsx';
import { byDistance, type LatLng } from './src/permits.ts';
import { PermitCheck } from './src/PermitCheck.tsx';
import { color } from './src/theme.ts';

const SHEET = 0.4; // bottom sheet height as a share of the screen; the map fills the rest and sits behind it

// Loads GET /plan and GET /options; pull to refresh or coming back to the app picks up a delay reported on the web panel.
function useServerData() {
  const [data, setData] = useState<ServerData | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ jobs, plan, agencies, streets, startDate, futureJobs }, { delay, options }] = await Promise.all([
        fetchPlan(),
        fetchOptions(),
      ]);
      setData({ jobs, plan, agencies, streets, startDate, futureJobs, delay, options });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && load());
    return () => sub.remove();
  }, [load]);
  return { data, error, loading, load };
}

// The citizen's location, if they allow it; without it the list keeps its default order.
function useHere() {
  const [here, setHere] = useState<LatLng | null>(null);
  useEffect(() => {
    Location.requestForegroundPermissionsAsync()
      .then(({ granted }) => (granted ? Location.getCurrentPositionAsync() : null))
      .then((p) => p && setHere([p.coords.latitude, p.coords.longitude]))
      .catch(() => {});
  }, []);
  return here;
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
  const here = useHere();
  const streets = useMemo(() => {
    const list = data ? neighborhood(data) : [];
    return here ? byDistance(list, here) : list;
  }, [data, here]);
  const insets = useSafeAreaInsets();
  const sheetHeight = useWindowDimensions().height * SHEET;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <StreetMap data={data} selected={selected} onSelect={setSelected} top={insets.top} bottom={sheetHeight} />

      <View style={[styles.title, { top: insets.top + 8 }]} pointerEvents="none">
        <Text style={styles.titleText}>Mahallem</Text>
        <Text style={styles.subtitle}>Erzincan merkez</Text>
        <MapLegend />
      </View>

      <View style={[styles.sheet, { height: sheetHeight }]}>
        <View style={styles.grabber} />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}
          refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={load} />}
        >
          {!data ? (
            error ? <Offline onRetry={load} /> : <Text style={styles.loading}>Yükleniyor…</Text>
          ) : selected ? (
            <StreetDetail street={streetWorks(selected, data)} agencies={data.agencies} onBack={() => setSelected(null)} />
          ) : (
            <>
              {error && <Text style={styles.stale}>Güncellenemedi, son veri gösteriliyor</Text>}
              <PermitCheck data={data} />
              <StreetList streets={streets} onSelect={setSelected} />
            </>
          )}
          <Text style={styles.note}>Kazı kararı ve izinler AYKOME'dedir.</Text>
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
  stale: { fontSize: 13, color: '#930005', textAlign: 'center' },
  note: { fontSize: 11, color: color.onSurfaceVariant, textAlign: 'center' },
});
