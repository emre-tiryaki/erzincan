# Veri modeli

Ortak TypeScript tipleri [shared/types.ts](../shared/types.ts) dosyasında tanımlıdır. Model birden fazla sokağı ve kurumu destekler. Her iş bir sokağa ve bir kuruma bağlıdır.

## Sokak, kurum ve iş

| Tip | Alan | Anlamı |
| --- | --- | --- |
| `Street` | `id`, `name` | Sokak kimliği ve kullanıcıya gösterilen ad. |
| `Street` | `lines` | Sokağın geometrisi: `[enlem, boylam]` noktalarından çizgiler. Haritalar ve mobil ruhsat kontrolü bunu kullanır. |
| `Agency` | `id`, `name` | Kurum kimliği ve kullanıcıya gösterilen ad. |
| `Job` | `id` | İş kimliği. Plan, gecikme ve bağımlılıklar bu kimliği kullanır. |
| `Job` | `streetId`, `agencyId` | İşin yapıldığı sokağın ve işi üstlenen kurumun kimlikleri. |
| `Job` | `type` | İşin görünen adı, örneğin İçme suyu hattı. |
| `Job` | `depth` | `Depth` değeri. `deep` derin hat, `shallow` sığ hat, `surface` yüzey işi. |
| `Job` | `depthMeters` | İsteğe bağlı, hattın yerden metre cinsinden derinliği. Haritadan iş eklerken iş türünden gelir (`frontend/src/format.ts`, `jobKinds`): kanalizasyon 2.0, içme suyu 1.5, elektrik 1.0, doğalgaz 0.8, fiber 0.5, asfalt 0.1. Sokağın 3B modeli ve derinlik çakışması uyarısı bunu kullanır. |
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
| `Job` | `earliestDay` | İsteğe bağlı. İş ilk plana girer ama bu günden önce başlamaz. Haritadaki formda seçilen tarih varsayılan olarak bu alana yazılır. |
| `Job` | `plannedDay` | İsteğe bağlı. İleri tarihli iş: ilk planın dışında, bu günde kendi kazısıyla yapılacak. Demo: `demoFutureJobs`. |
| `Violation` | `rule`, `jobId`, `message` | İhlal edilen kural, ilgili iş ve açıklama. |

`Rule` değerleri `urgent-first` (acil iş önce), `deep-first` (derin hat önce), `asphalt-last` (nihai asfalt son) ve `dependency` (ön koşul işler önce) şeklindedir.

Gün indeksleri sıfırdan başlar. `startDay: 1` ve `endDay: 6`, işin 1–5 indeksli günlerde sürdüğünü gösterir. Arayüz, planın başlangıç tarihine göre bu indeksleri takvim tarihine dönüştürür.

## Test verisi ve API örneği

Uygulama veritabanına hiçbir kayıt yüklemez. [Test verisi](../shared/test-data.ts) yalnızca testlerde kullanılır: Renkli Çakıl Sokağı'nda beş kurgusal kurumun altı işi ile ileri tarihli bir fiber işini içerir. İlk plan acil doğalgaz onarımıyla başlar, ardından içme suyu, kanalizasyon, elektrik ve fiber işleri gelir. Nihai asfalt en son yapılır. İlk plan 17. günde sona erer.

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

[SQLite deposu](../backend/src/demo-store.ts) ilk planı veritabanındaki işlerden hesaplar ve aktif gecikmeyi ayrı saklar. Bir işte `plannedDay` varsa o iş ilk plana girmez ve D seçeneğinde değerlendirilebilir. `earliestDay` (`jobs.earliest_day`) olan iş ilk plana girer, o günden önce başlamaz.

| Tablo | İçerik |
| --- | --- |
| `streets`, `agencies` | Sokak ve kurum kimlikleri ile adları; sokakta ayrıca çizgileri (`lines`, JSON). |
| `jobs`, `job_dependencies` | Temel ve ileri tarihli işler, sıralama ve iş bağımlılıkları. |
| `plan_settings` | İsteğe bağlı. Başlangıç tarihi, kış yasağı aralığı ve önerilen gecikme. Kayıt yoksa veritabanı açılırken bugünün tarihiyle (Türkiye saati) eklenir, plan o tarihte sabit kalır; kış yasağı ve önerilen gecikme yoktur. |
| `delays` | Sunucu yeniden başlatıldığında korunan tek aktif gecikme. |

[Şema](../backend/src/database.ts) ilk açılışta oluşturulur ve yalnızca Erzincan merkezinin gerçek sokakları ([OpenStreetMap anlık görüntüsü](../backend/src/erzincan-streets.json), © OpenStreetMap katkıcıları, ODbL) yazılır; iş, kurum veya sentetik kayıt yoktur. Testler kayıtlarını `buildApp`'e verir ve bunlar yalnızca yeni veritabanına yazılır. Jüri demosu için `POST /demo`, [demo işlerini](../shared/test-data.ts) boş bir veritabanında gerçek bir sokağa (Fevzi Paşa Caddesi) yazar; haritadaki "Demo verisini yükle" düğmesi bunu çağırır.

Şema sürümü `PRAGMA user_version` ile tutulur; güncel sürüm 5'tir (`jobs.earliest_day`: işin en erken başlangıç günü; sürüm 4 `jobs.depth_meters` ile hattın metre cinsinden derinliğini ekledi). Eski dosyalar açılışta şöyle işlenir:

| Sürüm | İçerik | Açılışta |
| --- | --- | --- |
| 1 | Eski sentetik seed | Silinir, boş olarak yeniden kurulur. |
| 2 (`depth_meters` sütunu var) | main'deki #67 sürümü: sentetik seed ve derinlikler | Silinir, boş olarak yeniden kurulur. |
| 2 (`depth_meters` sütunu yok) | Sokaksız oluşturulmuş gerçek kayıtlar | Sütunlar ve gerçek sokaklar eklenir, kayıtlar korunur. |
| 3 | Gerçek kayıtlar, derinlik yok | `depth_meters` ve `earliest_day` sütunları eklenir, kayıtlar korunur. |
| 4 | Gerçek kayıtlar, en erken başlangıç günü yok | `earliest_day` sütunu eklenir, kayıtlar korunur. |

Sonraki açılışlarda mevcut kayıtlar kullanılır. Yeni bir geçerli gecikme öncekinin yerini alır. `POST /reset` yalnızca aktif gecikmeyi siler. Varsayılan dosya `backend/data/demo.sqlite` konumundadır. `DB_PATH` ile ayrı bir dosya seçilebilir.

## Sentetik maliyet parametreleri

| Kalem | Birim tutar | Ne zaman eklenir? |
| --- | ---: | --- |
| Kazı ve geçici kapatma | 50.000 TL | Her kazıda. |
| Gecikme | 10.000 TL | İlk plana göre geciken her ek günde. |
| Yeniden asfaltlama | 25.000 TL | Geçici kapatmadan sonra aynı sokak yeniden kazıldığında. |

Planın tahmini maliyeti, işlerin kendi bedelleriyle bu ek kalemlerin toplamıdır. Nihai asfalt, iş bedellerine dahildir. Tüm tutarlar sentetiktir. Sabitler için [maliyet parametreleri](../planner/src/cost-parameters.ts) dosyasına, hesap kuralları ve A/B/C/D sonuçları için [planlama algoritması](planner-algorithm.md#demo-senaryosu) belgesine bakın.
