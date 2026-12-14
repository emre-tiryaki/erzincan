# Planlama algoritması (`planner/`)

Gecikme sonrası yeniden planlama yapan modül. Saf TypeScript ile yazıldı, framework bağımlılığı yok. Backend doğrudan import eder:

```ts
// backend/src/ altındaki bir modülden
import { buildInitialPlan, findBreakpoints, generateOptions } from '../../planner/src/planner.ts';
import type { Job, Delay, Option } from '../../shared/types.ts';
```

Tipler `shared/types.ts` içinde. Backend işleri ve plan ayarlarını SQLite'tan okur. `shared/test-data.ts` yalnızca testlerde kullanılır; uygulama veritabanına kayıt yüklemez.

## Varsayımlar

- Her sokağın kendi ekibi vardır. Bir sokağın işleri ardışık yürür, farklı sokakların işleri paralel yürür. Bir sokaktaki gecikme başka sokağın işlerini kaydırmaz; yalnızca `dependsOn` ile bağlı işler sokaklar arasında birbirini bekler. Demo tek sokakta geçer.
- Günler gün indeksidir (0 = ilk gün). Takvim tarihine çevirmek arayüzün işidir.
- İki iş arasında boş gün kalırsa sokak geçici olarak kapatılır. Sonraki iş yeni bir kazı sayılır.
- Demo planı 9 Kasım 2026'da başlar (gün 0). Gün indeksi bu tarihe göre sayılır.
- Gecikme `{ jobId, days }` şeklinde verilir. `days`, 1 ile 14 arasında bir tam sayıdır. İş, ilk plandaki başlangıcından `days` gün sonra başlayabilir.

### Bilinen sınırlamalar

Bu model hackathon kapsamı için bilinçli olarak basit tutuldu. Sonuçları yorumlarken şunları bilin:

- **Kazı sayımı ortak hendek varsayar.** Aynı sokakta arada boş gün kalmadan art arda yapılan işler, farklı kurumların olsalar da tek kazı sayılır. Demo ilk planında beş kurumun altı işi 1 kazıdır.
- **Tek günlük boşluk bile yeni kazıdır.** İki iş arasında 1 gün boşluk kalırsa sonraki iş yeni kazı ve yeniden asfalt sayılır (50.000 + 25.000 = 75.000 TL). Bir gecikme günü ise 10.000 TL'dir. Bu yüzden sonuçlar küçük boşluklara çok duyarlıdır.
- **Gecikme yalnızca başlangıç kaymasıdır.** İşin süresinin uzaması modellenmez.
- **Aynı anda tek aktif gecikme vardır.** Yeni gecikme bildirimi öncekinin yerine geçer (`POST /delay`).
- **"Bugün" kavramı yoktur.** Yeniden planlama 0. günden yapılır; gecikme bildirildiğinde geçmişte kalmış işler kilitlenmez. Demo verisinde bu bir fark yaratmaz.
- **Tek kış yasağı dönemi vardır.** Plan bir yıldan uzun sürerse sonraki kış modellenmez.

## Tahmini maliyet

Tutarlar sentetiktir ve TL cinsindendir. Birim tutarlar `planner/src/cost-parameters.ts` dosyasında tanımlıdır.

| Kalem | Birim tutar | Uygulama |
| --- | ---: | --- |
| Kazı ve geçici kapatma | 50.000 TL | Her sokağın ilk kazısına ve sonraki her kazısına |
| Gecikme | 10.000 TL | Seçeneğin ilk plana göre geç bittiği her gün için |
| Yeniden asfaltlama | 25.000 TL | Geçici kapatmadan sonra aynı sokağın her yeniden kazısında |

Toplam maliyet, iş bedelleri ile bu üç kalemin toplamıdır. Nihai asfalt iş bedellerine dahildir. İlk plan için gecikme sıfırdır.

## Kurallar

1. **`urgent-first`**: Acil iş ertelenmez. Aynı sokakta acil işin hazır olduğu gün hâlâ süren acil olmayan bir iş, acil işi geciktiremez. Planlayıcı, bekleyen bir acil iş hazır olduğunda bitmemiş olacak acil olmayan işi o sokakta başlatmaz (kış yasağı yüzünden bahara kayan iş de buna dahil). Acil işin kendisi geciktirilemez: `POST /delay` acil iş için `400` döner.
2. **`deep-first`**: Derin hat, sığ hattan önce yapılır. Bu kural yalnızca B seçeneğinde esnetilebilir.
3. **`asphalt-last`**: Nihai asfalt her zaman en son atılır.
4. **`dependency`**: Bir iş, `dependsOn` listesindeki işler bitmeden başlayamaz.

### Kış kazı yasağı

Büyükşehirler kışın yeni kazıya izin vermez. Yasak dönemi `WinterBan { startDay, endDay }` ile verilir (`endDay` hariç). Demo değeri `demoWinterBan`: 1 Aralık (22. gün) – 28 Şubat, 1 Mart 2027 (112. gün) serbest. İlk plan 17. günde biter; yasağa 5 gün pay kalır.

- Acil olmayan bir iş yasak dönemine taşarsa başlangıcı `endDay` gününe kayar.
- Acil işler muaftır, yasakta da yapılır.
- Diğer kurallar (derin önce, nihai asfalt en son) aynen geçerlidir.

`buildInitialPlan(jobs, ban?)` ve `generateOptions(jobs, delay, ban?)` yasağı isteğe bağlı parametre olarak alır. Backend yasak aralığını SQLite'taki plan ayarlarından alır.

Gecikme, yasaktan önce biten bir planı yasağa taşıdıysa seçeneğin `winterBan` alanı `true` olur. Gerekçe bahara kayan işleri ve gerçek gecikmeyi yazar ("… kış yasağına girdi ve 112. güne kaydı; gerçek gecikme 97 gün").

`checkRules(jobs, plan)` bir planın ihlallerini listeler.

## İlk plan: `buildInitialPlan(jobs)`

Açgözlü (greedy) sıralama yapar. Her adımda kurallara uyan ve bağımlılıkları bitmiş işler arasından en erken başlayabileni seçer (sokağının ekibi boşaldığında, hazır olduğunda ve bağımlılıkları bittiğinde). Aynı günde başlayabilenler arasında en öncelikliyi seçer. Öncelik sırası: acil, derin, sığ, yüzey, nihai asfalt.

### En erken başlangıç günü (`Job.earliestDay`)

Haritadaki formda seçilen tarih varsayılan olarak işin en erken başlangıç günüdür. İş ilk plana girer, ama bu günden önce başlamaz. Planlayıcı bu günleri gecikme için kullanılan hazır olma günleriyle (`Ready`) aynı yoldan verir: ilk planda, A/B/C/D seçeneklerinde ve kırılma noktalarında geçerlidir. Gecikmeli işin hazır olma günü bunun üstüne yazılır. Sokak meşgulse ya da kurallar (ör. derin hat önce) gerektiriyorsa planlayıcı işi seçilen günden sonraya koyar; form bunu ve işin ileri kaydıracağı mevcut işleri kaydetmeden önce `POST /jobs/preview` ile gösterir.

- Kurallar aynen geçerlidir: sığ hat, sokaktaki derin hat bitmeden başlamaz; nihai asfalt yine en sondadır; kış yasağı ve bağımlılıklar uygulanır.
- Acil iş, hazır olduğu gün bekleyen işlerin önüne geçer. Acil iş hazır olmadan başlayıp o güne kadar bitecek iş ihlal değildir; o gün hâlâ sürüp acil işi geciktiren iş `urgent-first` ihlalidir.
- Ayrı kazı isteniyorsa iş `plannedDay` ile kaydedilir (ileri tarihli iş, aşağıdaki D seçeneği).

## Seçenekler: `generateOptions(jobs, delay, ban?, future?)`

| Seçenek | Ne yapar | İzin verilen ihlal |
| --- | --- | --- |
| A: Bekle, sırayı koru | İlk plandaki sıra korunur. Gecikmeli iş hazır olana kadar beklenir. | Yok |
| B: Doğrulanmamış B | Bekleme süresi sığ hatlarla da doldurulur. Sığ hatlar derin hattan önce yapılabilir. | `deep-first` |
| C: Kurallara uygun yeniden sırala | Bekleme süresi yalnızca kurallara uyan işlerle (ör. başka derin hatlar) doldurulur. | Yok |
| D: İleri tarihli işi öne çek | Gecikmeli işin sokağındaki ileri tarihli işler (`future`) C gibi kurallara uygun sıralanıp aynı hendeğe alınır. | Yok |

A dışındaki her seçenek ayrıca `decideBy` taşır: A'dan farklı başlayan ilk işinin başlangıcından bir gün öncesi, en erken 0. gün. Seçenek bu günden sonra seçilirse uygulanamaz.

Her seçenek şu alanları içerir: `finishDay`, `delayDays` (ilk plana göre), `excavationCount`, `cost`, `violations`, `rationale` (Türkçe gerekçe metni), `winterBan` (kış yasağına giren iş var mı).

Eleme kuralları (parantez içinde `excluded` nedeni):

- İzin verilmeyen bir kuralı ihlal eden seçenek elenir ("Kurala aykırı: <ihlal mesajı>").
- B, gerçekten istisnaya ihtiyaç duymuyorsa (ihlali yoksa) elenir ("Derin hat önce kuralına istisna gerekmiyor.").
- Daha önce üretilmiş bir planın aynısı olan seçenek elenir ("A ile aynı planı üretiyor.").
- D, gecikmeli işin sokağında ileri tarihli iş yoksa ("… işinin sokağında ileri tarihli iş yok.") ya da onu öne çekmek kazı sayısını azaltmıyorsa ("İleri tarihli işi öne çekmek kazı sayısını azaltmıyor.") üretilmez.

Bu yüzden tek seçenek (yalnızca A) dönmesi geçerli bir sonuçtur. Örnek: fiber ya da asfalt gecikirse bekleme süresi kurallara uygun biçimde doldurulamaz. Seçenekler gevşetilmez; bunun yerine `explainOptions(jobs, delay, ban?, future?)` seçeneklerle birlikte elenen adayları ve nedenlerini (`excluded: [{ id, reason }]`) döndürür. `generateOptions` yalnızca seçenekleri döndürür.

### D: Gecikmeyi fırsata çevir

İleri tarihli işler (`Job.plannedDay`), ilk planın dışında, kendi kazısıyla o günde yapılacak işlerdir. Demo: `demoFutureJobs` içinde 150. günde (≈5 ay sonra) planlı "Fiber hat genişletme". Backend `/options` için bunları verir.

D, C ile karşılaştırılır. D yoksa ileri tarihli her iş ayrıca bir kazı ve yeniden asfaltlama demektir:

- Kazı kazancı = C'nin kazıları + ileri tarihli iş sayısı − D'nin kazıları
- Tasarruf = (C maliyeti + ileri tarihli işlerin bedeli + her biri için kazı ve yeniden asfaltlama) − D maliyeti

Gerekçe ikisini yazar: "… öne çekilir, İçme suyu hattı gecikmesiyle açılan hendekte yapılır: 1 kazı ve 55.000 TL tasarruf." TL tasarrufu ayrıca D'nin `savings` alanında gelir; D'nin `cost` değeri öne çekilen işin bedelini de içerdiği için C'ninkiyle doğrudan karşılaştırılamaz. Seçenekler ekranı D kartında bunu "Ayrı yapılsaydı +55.000 TL daha pahalı olurdu." diye gösterir.

Not: D'nin `cost` alanı ileri tarihli işin bedelini de içerdiği için diğer seçeneklerle doğrudan karşılaştırılamaz. Tasarruf gerekçede yazılır.

Bu genel ortak hendek optimizasyonu değildir. Yalnızca gecikme anında, aynı sokaktaki ileri tarihli işi öne çekme önerisidir.

## Kırılma noktaları: `findBreakpoints(jobs, jobId, ban?, maxDays = 60)`

Gecikme olmadan önce uyarır: "Bu iş kaç gün gecikirse plan çöker?"

- İş 0'dan `maxDays` güne kadar her gün gecikmeyle planlanır. 1–14 gün sınırı burada uygulanmaz.
- 0. gün ilk plandır. Diğer günlerde kurallara uyan (`violations` boş) en ucuz seçeneğe bakılır. İleri tarihli işler verilmez, D seçeneği dahil edilmez.
- Sonuç üç türden biridir:
  - `winter-ban` ("Kış yasağına girer, iş bahara kalır"): seçenek kış yasağına giriyor.
  - `extra-digs` ("+N kazı"): yasak yok ama ilk plana göre N ek kazı gerekiyor.
  - `absorbed` ("Plan esner"): ek kazı ya da yasak yok.
- Aynı sonucu veren ardışık günler `{ fromDays, toDays, kind, extraDigs, label }` aralığında birleşir. `extraDigs` yalnızca `extra-digs` için doludur, diğer türlerde 0'dır.

Demo sonucu (su işi, `demoWinterBan` ile): **0–4 gün plan esner, 5–9 gün +1 kazı, 10–60 gün kış yasağı.** Kanalizasyon 4 günlük beklemeyi doldurur. 5–9 günlük gecikmede kurallara uygun plan bir geçici kapatmayla (ek kazı) yasaktan önce biter. 10 gün ve üstünde asfalt yasağın başını (22. gün) aşar ve bahara kalır. Yasak verilmezse sonuç 0–4 esner, 5–60 +1 kazı olur.

**Doğrulanmamış B istisnasının tanımı (varsayım, ekipçe teyit edilmeli):** Sığ hat, derin hattan önce döşenir. Bu yalnızca derin kazının yeni sığ hatlara zarar vermeyeceği sahada doğrulanırsa uygulanabilir. B'nin gerekçe metni bunu açıkça yazar. B'nin `violations` alanı da `deep-first` ihlallerini taşır.

## Derinlik çakışması: `findDepthConflicts(jobs, threshold = 0.3)`

Aynı `streetId` üzerindeki, farklı kurumlara ait her iş çiftine bakar (bir kurum kendi hatlarını kendisi koordine eder). Derinlik farkı `DEPTH_CONFLICT_METERS` (0.3 m) değerinin altındaysa `{ jobId, withJobId, streetId, gapMeters }` döner. `depthMeters` alanı olmayan işler ve nihai asfalt atlanır. Tarihe bakmaz: bir sokağın işleri planda zaten ardışıktır.

Harita ekranı bu fonksiyonu veritabanındaki tüm işlerle (ilk plan ve ileri tarihli) çağırır. Demo verisinde doğalgaz (0.8 m) ile elektrik (1.0 m) aynı sokakta olduğu için kırmızı uyarı çıkar; aynı kurumun fiber hattı ile fiber genişletmesi çakışma sayılmaz. Uyarı yalnızca öneridir.

## Demo senaryosu

İçme suyu işi 6 gün gecikir. İlk plan 17. günde, yani yasaktan 5 gün önce biter. Kurallara uygun C ve D yasaktan önce biter; beklemek (A) ise asfaltı yasağa iter ve 6 günlük gecikme gerçekte ~3 aya döner:

| | Bitiş | Gecikme | Kazı | Maliyet | Kış yasağı |
| --- | --- | --- | --- | --- | --- |
| İlk plan | 17. gün | – | 1 | 950.000 TL | – |
| A | 114. gün | +97 | 3 | 2.070.000 TL | Asfalt kayar |
| B | 17. gün | +0 | 1 | 950.000 TL | Girmez |
| C | 19. gün | +2 | 2 | 1.045.000 TL | Girmez |
| D | 21. gün | +4 | 2 | 1.125.000 TL | Girmez |

D, 150. günde ayrı kazıyla yapılacak fiber genişletmeyi C'nin hendeğine alır: C + ayrı fiber kazısı 3 kazı ve 1.180.000 TL tutarken D 2 kazı ve 1.125.000 TL tutar (1 kazı, 55.000 TL tasarruf).
