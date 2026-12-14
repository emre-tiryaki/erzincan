# Mobil uygulama (`mobile/`)

Son kullanıcı (mahalle sakini) için Expo + React Native uygulaması. Sakin, sokağında hangi kazının ne zaman yapılacağını, gecikme olup olmadığını ve sokağın ne zaman asfaltlanıp açılacağını görür. Yalnızca bilgi verir; karar ve izin AYKOME'dedir.

## Ekran

Tek ekran, gezinme yok. Harita tüm ekranı kaplar; altta ekranın %40'ı kadar bir panel (sheet) haritanın üstünde durur.

- **Harita** (`react-native-maps`): web'deki sokak verisi (`frontend/src/data/roads.json`). Renk sokak durumunu gösterir: kırmızı kazı sürüyor, turuncu planlandı, yeşil tamamlandı, gri çalışma yok. Seçili sokak mavidir. Sokağa dokununca seçilir.
- **Liste**: çalışması olan sokaklar, kazısı sürenler önce.
- **Sokak detayı**: gecikme uyarısı, asfalt tarihi ve işlerin Gantt şeması (`mobile/src/Gantt.tsx`). Biten işler soluk, süren iş kalın çizilir; kesikli kırmızı çizgi bugündür.

## Web ile ortak kod

`mobile/src/shared.ts` tek köprüdür. Web'in veri katmanını (`frontend/src/api.ts`), biçimlendirmesini (`frontend/src/format.ts`) ve sokak verisini (`frontend/src/data/roads.ts`) olduğu gibi yeniden dışa aktarır. Böylece iki istemci aynı planı gösterir. API gelince yalnızca `frontend/src/api.ts` değişir.

Web bileşenleri DOM ve Tailwind kullandığı için React Native'de çalışmaz. Bu yüzden görsel bileşenler ayrıdır; renkler `mobile/src/theme.ts` içinde `frontend/src/index.css` token'larıyla aynıdır.

Metro, depo dışındaki dosyaları `metro.config.js` içindeki `watchFolders` ile çözer.

## Sentetik senaryo

`mobile/src/neighborhood.ts` dört sokağa demo planını bugüne göre farklı başlangıçlarla yerleştirir. Fevzi Paşa Caddesi'nde içme suyu işi 6 gün gecikir (A seçeneği planı: sıra korunur, beklenir).
