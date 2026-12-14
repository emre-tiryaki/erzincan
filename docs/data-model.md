# Veri modeli

Ortak TypeScript tipleri [shared/types.ts](../shared/types.ts) dosyasında tanımlıdır. Model birden fazla sokağı ve kurumu destekler. Her iş bir sokağa ve bir kuruma bağlıdır.

## Sokak, kurum ve iş

| Tip | Alan | Anlamı |
| --- | --- | --- |
| `Street` | `id`, `name` | Sokak kimliği ve kullanıcıya gösterilen ad. |
| `Agency` | `id`, `name` | Kurum kimliği ve kullanıcıya gösterilen ad. |
| `Job` | `id` | İş kimliği. Plan, gecikme ve bağımlılıklar bu kimliği kullanır. |
| `Job` | `streetId`, `agencyId` | İşin yapıldığı sokağın ve işi üstlenen kurumun kimlikleri. |
| `Job` | `type` | İşin görünen adı, örneğin İçme suyu hattı. |
| `Job` | `depth` | `Depth` değeri. `deep` derin hat, `shallow` sığ hat, `surface` yüzey işi. |
| `Job` | `depthMeters` | İsteğe bağlı, hattın yerden metre cinsinden derinliği. Demo değerleri: kanalizasyon 2.0, içme suyu 1.5, elektrik 1.0, doğalgaz 0.8, fiber 0.5, asfalt 0.1. Harita ekranındaki 3B görünüm ve derinlik çakışması uyarısı bunu kullanır. |
| `Job` | `durationDays`, `cost` | İşin gün cinsinden süresi ve TL cinsinden kendi bedeli. |
| `Job` | `urgent` | İşin acil olup olmadığını belirtir. |
| `Job` | `dependsOn` | İsteğe bağlı iş kimlikleri listesi. Bu işler bitince ilgili iş başlayabilir. |
| `Job` | `finalAsphalt` | İsteğe bağlı işaret. `true` ise iş, aynı sokakta diğer işlerden sonra yapılacak nihai asfaltı temsil eder. |

## Derinlik çakışması

`DepthConflict` (`jobId`, `withJobId`, `streetId`, `gapMeters`): aynı sokakta derinlik farkı 0.3 m'den az olan iki hat. Yalnızca uyarıdır, karar AYKOME'nindir. Hesap: [planner-algorithm.md](planner-algorithm.md#derinlik-çakışması-finddepthconflictsjobs-threshold--03).

## Plan ve gecikme

| Tip | Alan | Anlamı |
| --- | --- | --- |
| `ScheduledJob` | `jobId`, `startDay`, `endDay` | İş kimliği, başlangıç günü ve çalışma aralığına dahil olmayan bitiş günü. |
| `Plan` | `jobs`, `finishDay` | Zamanlanmış iş kayıtları ve son işin bitiş günü. |
| `Plan` | `excavationCount`, `cost` | Sokak bazında hesaplanan toplam kazı sayısı ve planın tahmini TL maliyeti. |
| `Delay` | `jobId`, `days` | Geciken iş ve ilk plandaki başlangıcının kaç gün ertelendiği. `days`, 1 ile 14 arasında bir tam sayıdır. |
| `Option` | `id`, `title`, `plan` | A, B, C veya D kimliği, görünen başlık ve yeniden hesaplanan plan. |
| `Option` | `finishDay`, `excavationCount`, `cost` | Seçenek planının bitişi, kazı sayısı ve tahmini TL maliyeti. |
| `Option` | `delayDays` | Seçenek planının ilk plandan kaç gün geç bittiği. Gecikme telafi edilirse sıfır olabilir. |
| `Option` | `violations`, `rationale` | Kural ihlalleri ve kullanıcıya gösterilen gerekçe. |
| `Option` | `winterBan` | Gecikme planı kış kazı yasağına taşıdı ve en az bir iş yasak sonrasına kaydı. |
| `WinterBan` | `startDay`, `endDay` | Acil olmayan işlerin yapılamadığı kış yasağı aralığı (`endDay` hariç). Demo: `demoWinterBan`, 17–107. günler. |
| `Job` | `plannedDay` | İsteğe bağlı. İleri tarihli iş: ilk planın dışında, bu günde kendi kazısıyla yapılacak. Demo: `demoFutureJobs`. |
| `Violation` | `rule`, `jobId`, `message` | İhlal edilen kural, ilgili iş ve açıklama. |

`Rule` değerleri `urgent-first` (acil iş önce), `deep-first` (derin hat önce), `asphalt-last` (nihai asfalt son) ve `dependency` (ön koşul işler önce) şeklindedir.

Gün indeksleri sıfırdan başlar. `startDay: 1` ve `endDay: 6`, işin 1–5 indeksli günlerde sürdüğünü gösterir. Arayüz, planın başlangıç tarihine göre bu indeksleri takvim tarihine dönüştürür.

## Demo senaryosu ve API örneği

[Başlangıç verisi](../shared/demo-data.ts), Renkli Çakıl Sokağı'nda beş kurgusal kurumun altı işi ile ileri tarihli bir fiber işini içerir. İlk plan acil doğalgaz onarımıyla başlar, ardından içme suyu, kanalizasyon, elektrik ve fiber işleri gelir. Nihai asfalt en son yapılır. İlk plan 17. günde sona erer.

`GET /plan` yanıtında üstteki `jobs` dizisi iş tanımlarını, `plan.jobs` dizisi zamanlanmış kayıtları taşır. Aşağıdaki örnek yalnızca plan alanlarını ve içme suyu işini gösterir. Plan toplamları altı işin tamamına aittir. Sokaklar, kurumlar, ileri tarihli işler ve diğer alanlar için [API sözleşmesine](api.md#get-plan) bakın.

```json
{
  "jobs": [
    {
      "id": "icme-suyu",
      "streetId": "demo-sokak",
      "agencyId": "su-kanalizasyon",
      "type": "İçme suyu hattı",
      "depth": "deep",
      "durationDays": 5,
      "cost": 300000,
      "urgent": false
    }
  ],
  "plan": {
    "jobs": [{ "jobId": "icme-suyu", "startDay": 1, "endDay": 6 }],
    "finishDay": 17,
    "excavationCount": 1,
    "cost": 950000
  }
}
```

Demo gecikmesinde içme suyu işi ilk plandaki başlangıcından altı gün sonra hazır olur.

```json
{ "jobId": "icme-suyu", "days": 6 }
```

## SQLite deposu

[SQLite deposu](../backend/src/demo-store.ts) ilk planı veritabanındaki işlerden hesaplar ve aktif gecikmeyi ayrı saklar. Bir işte `plannedDay` varsa o iş ilk plana girmez ve D seçeneğinde değerlendirilebilir.

| Tablo | İçerik |
| --- | --- |
| `streets`, `agencies` | İşlerin referans verdiği sokak ve kurum kimlikleri ile adları. |
| `jobs`, `job_dependencies` | Temel ve ileri tarihli işler, sıralama ve iş bağımlılıkları. |
| `plan_settings` | Başlangıç tarihi, kış yasağı aralığı ve önerilen demo gecikmesi. |
| `street_scenarios` | Mobil demo için harita sokaklarının göreli başlangıç günleri. |
| `delays` | Sunucu yeniden başlatıldığında korunan tek aktif gecikme. |

[Şema ve seed](../backend/src/database.ts) ilk açılışta tek işlemde oluşturulur. Sonraki açılışlarda mevcut kayıtlar kullanılır. Şema sürümü `PRAGMA user_version` ile tutulur. Sürüm 2 `jobs.depth_meters` sütununu ekler; sürüm 1 dosyası açılınca sütun eklenir ve demo derinlikleri iş kimliğine göre doldurulur. Yeni bir geçerli gecikme öncekinin yerini alır. `POST /reset` yalnızca aktif gecikmeyi siler. Varsayılan dosya `backend/data/demo.sqlite` konumundadır. `DB_PATH` ile ayrı bir dosya seçilebilir.

## Sentetik maliyet parametreleri

| Kalem | Birim tutar | Ne zaman eklenir? |
| --- | ---: | --- |
| Kazı ve geçici kapatma | 50.000 TL | Her kazıda. |
| Gecikme | 10.000 TL | İlk plana göre geciken her ek günde. |
| Yeniden asfaltlama | 25.000 TL | Geçici kapatmadan sonra aynı sokak yeniden kazıldığında. |

Planın tahmini maliyeti, işlerin kendi bedelleriyle bu ek kalemlerin toplamıdır. Nihai asfalt, iş bedellerine dahildir. Tüm tutarlar sentetiktir. Sabitler için [maliyet parametreleri](../planner/src/cost-parameters.ts) dosyasına, hesap kuralları ve A/B/C/D sonuçları için [planlama algoritması](planner-algorithm.md#demo-senaryosu) belgesine bakın.
