# Mobil uygulama (`mobile/`)

Son kullanıcı (mahalle sakini) için Expo + React Native uygulaması. Sakin, sokağında hangi kazının ne zaman yapılacağını, gecikme olup olmadığını ve sokağın ne zaman asfaltlanıp açılacağını görür. Yalnızca bilgi verir; karar ve izin AYKOME'dedir.

## Ekran

Tek ekran, gezinme yok. Harita tüm ekranı kaplar; altta ekranın %40'ı kadar bir panel (sheet) haritanın üstünde durur.

- **Harita** (`react-native-maps`): veritabanındaki sokaklar ve çizgileri (`GET /plan` yanıtındaki `streets`). Veritabanında sokak yoksa harita Erzincan merkezinde boş açılır. Renk sokak durumunu gösterir: kırmızı kazı sürüyor, turuncu planlandı, yeşil tamamlandı, gri çalışma yok. Seçili sokak mavidir. Başlık kartında dört renk nokta ve etiketle açıklanır (`MapLegend`, `mobile/src/StreetMap.tsx`). Sokağa dokununca seçilir. Harita sokaklara ilk yüklemede ve seçim değişince sığdırılır; yenileme kullanıcının kaydırdığı görünümü korur.
- **Liste**: veritabanında işi olan sokaklar, kazısı sürenler önce. Sokak kartları yan yana dizilir, liste sağa kaydırılır. Uygulama açılışta konum izni ister; izin verilirse sokaklar telefona uzaklığa göre (`byDistance`, `mobile/src/permits.ts`) yakından uzağa sıralanır ve satırda mesafe yazar ("350 m", "1,5 km"). İzin yoksa varsayılan sıra kalır. Kayıt yoksa "Kayıtlı kazı çalışması yok." yazar.
- **Sokak detayı**: gecikme uyarısı, kış yasağı uyarısı, asfalt tarihi ve işlerin Gantt şeması (`mobile/src/Gantt.tsx`). Biten işler soluk, süren iş kalın çizilir; kesikli kırmızı çizgi bugündür.

## "Bu kazı kayıtlı mı?" (vatandaş denetçi)

Sokak listesinin üstündeki düğme, telefonun GPS konumunu (`expo-location`) ruhsatlı kazı alanlarıyla karşılaştırır (`mobile/src/permits.ts`):

- Konum bir alanın içindeyse ve o sokakta süren ya da planlı iş varsa: "Kayıtlı: kurum, iş, bitiş tarihi". Konum birden çok işli sokağın alanındaysa (ör. kavşak) en yakın sokağın işi gösterilir.
- Değilse: "Bu konumda kayıtlı kazı yok. Ruhsatsız olabilir. 153'e bildir." ve 153'ü arayan düğme.

Uygulama hassas konum ister (`Location.Accuracy.High`). GPS hata payı (`coords.accuracy`) 20 m tampondan büyükse ya da bilinmiyorsa sonuç vermez; "Konum yeterince hassas değil" der. Böylece ruhsatlı bir kazı yanlışlıkla ihbar edilmez.

Kazı alanı, işi olan sokağın veritabanındaki çizgisine 20 m (`PERMIT_BUFFER_M`) mesafedeki bölgedir. Kontrol, noktanın sokak çizgisine uzaklığını metre cinsinden hesaplayan saf bir fonksiyondur. Uygulama yalnızca işaretler; karar AYKOME'dedir.

Yalnızca telefonun gerçek konumu kullanılır; sabit demo konumu yoktur.

## Web ile ortak kod

`mobile/src/shared.ts` tek köprüdür. Web'in API istemcisini (`frontend/src/api.ts`) ve biçimlendirmesini (`frontend/src/format.ts`) olduğu gibi yeniden dışa aktarır. Böylece iki istemci backend'le aynı biçimde konuşur.

Web bileşenleri DOM ve Tailwind kullandığı için React Native'de çalışmaz. Bu yüzden görsel bileşenler ayrıdır; renkler `mobile/src/theme.ts` içinde `frontend/src/index.css` token'larıyla aynıdır.

Metro, depo dışındaki dosyaları `metro.config.js` içindeki `watchFolders` ile çözer.

## Backend bağlantısı

Uygulama açılışta `GET /plan` ve `GET /options` çağırır ([API](api.md)). Mobil hiçbir zaman gecikme göndermez; yalnızca sunucudaki aktif gecikmeyi okur. Web panelinden bildirilen gecikme, panel aşağı çekilerek ya da uygulama öne gelince (`AppState` `active`) yenilenince mobilde görünür. Yenileme başarısız olursa son veri kalır ve listenin üstünde "Güncellenemedi, son veri gösteriliyor" uyarısı çıkar.

API adresi `mobile/src/api-base.ts` içinde belirlenir: `EXPO_PUBLIC_API_URL` verilmişse o, yoksa Expo dev sunucusunun çalıştığı bilgisayarın IP'si ve 3000 portu. Telefon ile bilgisayar aynı ağda olmalı ve backend çalışmalıdır (`cd backend && npm run dev`). Sunucuya ulaşılamazsa uygulama adresi gösterir ve "Tekrar dene" düğmesi sunar.

## Tarihler

`mobile/src/neighborhood.ts`, her sokağın işlerini veritabanındaki planla takvime yerleştirir: gün 0, `GET /plan` yanıtındaki `startDate` tarihidir. İşin durumu (bitti, sürüyor, planlı) bugünün tarihiyle karşılaştırılarak bulunur. Sunucuda aktif gecikme varsa A seçeneğinin planı kullanılır; sokağın gecikmesi yalnızca plan işlerinden hesaplanır: sokaktaki son plan işinin bitişinin ilk plana göre kayması kadardır. "Asfalt ve sokağın açılması" tarihi nihai asfalt işinin (`finalAsphalt`) bitişidir. İleri tarihli işler (`futureJobs`, `plannedDay`) plan dışında ayrı kazıdır: gecikmeyi, asfalt tarihini ve Gantt'ı etkilemez; sokak detayında ayrı satırda gösterilir ("Ayrıca: Fiber hat genişletme, 8 Nisan"). Yalnızca ileri tarihli işi olan sokak listede planlı görünür. Kurum adları da `GET /plan` yanıtından gelir.

Kış yasağı uyarısı: `GET /plan` yanıtında `winterBan` varsa, sokağın bitmemiş acil olmayan işlerinin son bitiş gününden yasağın başlangıcına kalan gün planner'ın `daysToWinterBan` fonksiyonuyla hesaplanır. Bu sayı 14 günü (`WINTER_WARN_DAYS`) geçmiyorsa sokak detayında "6 gün daha gecikirse kazı yasağına girer, bitiş bahara kalır." uyarısı çıkar. Acil işler yasaktan muaf olduğu için sayılmaz. İşler zaten yasak sonrasına kaymışsa uyarı çıkmaz; gecikme uyarısı bahar tarihini gösterir. Sentetik veya uydurma senaryo yoktur.
