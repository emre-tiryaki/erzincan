# Mobil uygulama (`mobile/`)

Son kullanıcı (mahalle sakini) için Expo + React Native uygulaması. Sakin, sokağında hangi kazının ne zaman yapılacağını, gecikme olup olmadığını ve sokağın ne zaman asfaltlanıp açılacağını görür. Yalnızca bilgi verir; karar ve izin AYKOME'dedir.

## Ekran

Tek ekran, gezinme yok. Harita tüm ekranı kaplar; altta ekranın %40'ı kadar bir panel (sheet) haritanın üstünde durur.

- **Harita** (`react-native-maps`): web'deki sokak verisi (`frontend/src/data/roads.json`). Renk sokak durumunu gösterir: kırmızı kazı sürüyor, turuncu planlandı, yeşil tamamlandı, gri çalışma yok. Seçili sokak mavidir. Sokağa dokununca seçilir.
- **Liste**: çalışması olan sokaklar, kazısı sürenler önce. Yatay kaydırılır, kartlar tek tek oturur; kart içerikleri ortalıdır.
- **Sokak detayı**: gecikme uyarısı, asfalt tarihi ve işlerin Gantt şeması (`mobile/src/Gantt.tsx`). Biten işler soluk, süren iş kalın çizilir; kesikli kırmızı çizgi bugündür.

## "Bu kazı kayıtlı mı?" (vatandaş denetçi)

Sokak listesinin üstündeki düğme, telefonun GPS konumunu (`expo-location`) ruhsatlı kazı alanlarıyla karşılaştırır (`mobile/src/permits.ts`):

- Konum bir alanın içindeyse ve o sokakta süren ya da planlı iş varsa: "Kayıtlı: kurum, iş, bitiş tarihi".
- Değilse: "Bu konumda kayıtlı kazı yok. Ruhsatsız olabilir. 153'e bildir." ve 153'ü arayan düğme.

Kazı alanları sentetiktir: sokak senaryosu olan her sokak için sokağı ~20 m payla saran bir dikdörtgen poligon. Kontrol saf bir nokta-poligon fonksiyonudur (ışın atma). Uygulama yalnızca işaretler; karar AYKOME'dedir.

Sahnede GPS'e güvenmemek için "Demo konumu" anahtarı açılınca konum Fevzi Paşa Caddesi üzerindeki sabit bir noktaya (`demoLocation`) sabitlenir.

## Web ile ortak kod

`mobile/src/shared.ts` tek köprüdür. Web'in API istemcisini (`frontend/src/api.ts`), biçimlendirmesini (`frontend/src/format.ts`) ve sokak verisini (`frontend/src/data/roads.ts`) olduğu gibi yeniden dışa aktarır. Böylece iki istemci backend'le aynı biçimde konuşur.

Web bileşenleri DOM ve Tailwind kullandığı için React Native'de çalışmaz. Bu yüzden görsel bileşenler ayrıdır; renkler `mobile/src/theme.ts` içinde `frontend/src/index.css` token'larıyla aynıdır.

Metro, depo dışındaki dosyaları `metro.config.js` içindeki `watchFolders` ile çözer.

## Backend bağlantısı

Uygulama açılışta `GET /plan` ve `GET /options` çağırır ([API](api.md)). Mobil hiçbir zaman gecikme göndermez; yalnızca sunucudaki aktif gecikmeyi okur. Web panelinden bildirilen gecikme, panel aşağı çekilerek yenilenince mobilde görünür.

API adresi `mobile/src/api-base.ts` içinde belirlenir: `EXPO_PUBLIC_API_URL` verilmişse o, yoksa Expo dev sunucusunun çalıştığı bilgisayarın IP'si ve 3000 portu. Telefon ile bilgisayar aynı ağda olmalı ve backend çalışmalıdır (`cd backend && npm run dev`). Sunucuya ulaşılamazsa uygulama adresi gösterir ve "Tekrar dene" düğmesi sunar.

## Sentetik senaryo

`mobile/src/neighborhood.ts`, API'den gelen sokak senaryolarına göre planı bugüne göre farklı başlangıçlarla gösterir. Kurum adları da `GET /plan` yanıtından gelir. Sunucuda aktif gecikme varsa seed verisindeki Fevzi Paşa Caddesi bunu A seçeneğiyle gösterir. Gecikme sıfırlanınca bu gösterim de temizlenir.
