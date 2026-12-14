# Planlama algoritması (`planner/`)

Gecikme sonrası yeniden planlama yapan modül. Saf TypeScript ile yazıldı, framework bağımlılığı yok. Backend doğrudan import eder:

```ts
// backend/src/ altındaki bir modülden
import { buildInitialPlan, generateOptions } from '../../planner/src/planner.ts';
import type { Job, Delay, Option } from '../../shared/types.ts';
```

Tipler `shared/types.ts` içinde. Sentetik demo verisi `shared/demo-data.ts` içinde (`demoJobs`, `demoDelay`).

## Varsayımlar

- Tek ekip varsayımıyla işler ardışık yürür. Demo tek sokakta geçer.
- Günler gün indeksidir (0 = ilk gün). Takvim tarihine çevirmek arayüzün işidir.
- İki iş arasında boş gün kalırsa sokak geçici olarak kapatılır. Sonraki iş yeni bir kazı sayılır.
- Gecikme `{ jobId, days }` şeklinde verilir. `days`, 1 ile 14 arasında bir tam sayıdır. İş, ilk plandaki başlangıcından `days` gün sonra başlayabilir.

## Tahmini maliyet

Tutarlar sentetiktir ve TL cinsindendir. Birim tutarlar `planner/src/cost-parameters.ts` dosyasında tanımlıdır.

| Kalem | Birim tutar | Uygulama |
| --- | ---: | --- |
| Kazı ve geçici kapatma | 50.000 TL | Her sokağın ilk kazısına ve sonraki her kazısına |
| Gecikme | 10.000 TL | Seçeneğin ilk plana göre geç bittiği her gün için |
| Yeniden asfaltlama | 25.000 TL | Geçici kapatmadan sonra aynı sokağın her yeniden kazısında |

Toplam maliyet, iş bedelleri ile bu üç kalemin toplamıdır. Nihai asfalt iş bedellerine dahildir. İlk plan için gecikme sıfırdır.

## Kurallar

1. **`urgent-first`**: Acil iş ertelenmez. Hiçbir acil olmayan iş, acil işten önce başlayamaz.
2. **`deep-first`**: Derin hat, sığ hattan önce yapılır. Bu kural yalnızca B seçeneğinde esnetilebilir.
3. **`asphalt-last`**: Nihai asfalt her zaman en son atılır.
4. **`dependency`**: Bir iş, `dependsOn` listesindeki işler bitmeden başlayamaz.

`checkRules(jobs, plan)` bir planın ihlallerini listeler.

## İlk plan: `buildInitialPlan(jobs)`

Açgözlü (greedy) sıralama yapar. Her adımda kurallara uyan, bağımlılıkları bitmiş ve hazır olan işler arasından en öncelikliyi seçer. Öncelik sırası: acil, derin, sığ, yüzey, nihai asfalt.

## Seçenekler: `generateOptions(jobs, delay)`

| Seçenek | Ne yapar | İzin verilen ihlal |
| --- | --- | --- |
| A: Bekle, sırayı koru | İlk plandaki sıra korunur. Gecikmeli iş hazır olana kadar beklenir. | Yok |
| B: Doğrulanmamış B | Bekleme süresi sığ hatlarla da doldurulur. Sığ hatlar derin hattan önce yapılabilir. | `deep-first` |
| C: Kurallara uygun yeniden sırala | Bekleme süresi yalnızca kurallara uyan işlerle (ör. başka derin hatlar) doldurulur. | Yok |

Her seçenek şu alanları içerir: `finishDay`, `delayDays` (ilk plana göre), `excavationCount`, `cost`, `violations`, `rationale` (Türkçe gerekçe metni).

Eleme kuralları:

- İzin verilmeyen bir kuralı ihlal eden seçenek elenir.
- B, gerçekten istisnaya ihtiyaç duymuyorsa (ihlali yoksa) elenir.
- Daha önce üretilmiş bir planın aynısı olan seçenek elenir.

Bu yüzden tek seçenek (yalnızca A) dönmesi geçerli bir sonuçtur. Örnek: acil iş, fiber ya da asfalt gecikirse bekleme süresi kurallara uygun biçimde doldurulamaz.

**Doğrulanmamış B istisnasının tanımı (varsayım, ekipçe teyit edilmeli):** Sığ hat, derin hattan önce döşenir. Bu yalnızca derin kazının yeni sığ hatlara zarar vermeyeceği sahada doğrulanırsa uygulanabilir. B'nin gerekçe metni bunu açıkça yazar. B'nin `violations` alanı da `deep-first` ihlallerini taşır.

## Demo senaryosu

İçme suyu işi 6 gün gecikir:

| | Bitiş | Gecikme | Kazı | Maliyet |
| --- | --- | --- | --- | --- |
| İlk plan | 17. gün | – | 1 | 950.000 TL |
| A | 23. gün | +6 | 2 | 1.085.000 TL |
| B | 17. gün | +0 | 1 | 950.000 TL |
| C | 19. gün | +2 | 2 | 1.045.000 TL |
