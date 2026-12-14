# API

Fastify sunucusu ([backend/](../backend/)) varsayılan olarak `http://localhost:3000` adresinde çalışır (`PORT` ile değiştirilebilir). CORS yalnızca `CORS_ORIGIN` adresine izin verir; varsayılan `http://localhost:5173`. Giriş yoktur.

Alanların anlamları ve TypeScript tipleri için [veri modeli](data-model.md) belgesine ve [shared/types.ts](../shared/types.ts) dosyasına bakın. Önemli notlar:

- Günler, planın başlangıcından itibaren sıfırdan sayılan gün indeksleridir. `endDay` hariçtir: `startDay: 1, endDay: 6` işin 1–5. günlerde sürdüğünü gösterir. Takvim tarihine çevirmek arayüzün işidir.
- Tutarlar TL cinsindendir ve sentetiktir.
- Atamalar, iş bazındaki gecikmeler ve geçerli sokak planları SQLite'ta saklanır. Varsayılan dosya `backend/data/demo.sqlite` konumundadır.
- Sonuçlar yalnızca öneridir; karar ve izin AYKOME'dedir.

## Uç noktalar

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/health` | Sunucu ayakta mı? |
| `GET` | `/streets` | SQLite yol kataloğu. `bbox` için güney, batı, kuzey, doğu sırasıyla bir koordinat kutusu; `search` ve `id` için isteğe bağlı filtreler. |
| `GET` | `/street-plans` | İşi bulunan sokaklar, iş sayısı ve geçerli plan durumu. |
| `GET` / `POST` | `/jobs` | Kayıtlı işler ve seçilen sokakta yeni sentetik iş oluşturma. |
| `POST` | `/jobs/:jobId/assignment` | `{ "streetId": "...", "startDay": 3 }` ile işin sokağını ve en erken başlangıcını kaydeder. |
| `GET` | `/plan?streetId=…` | Seçili sokağın işleri, ilk planı ve varsa `publishedPlan` alanı. |
| `POST` | `/delay` | Gecikmeyi kaydeder, bozulan planı ve çakışmaları döndürür. |
| `GET` | `/options?streetId=…&jobId=…` | Seçili işin gecikmesine göre bağımsız sokak seçenekleri. |
| `POST` | `/streets/:streetId/plan` | `jobId`, `days` ve `optionId` ile kurallara uygun seçeneği geçerli plan olarak kaydeder. |
| `POST` | `/reset?streetId=…&jobId=…` | Seçilen işin gecikmesini ve sokağın geçerli planını temizler. `jobId` yoksa sokağın tüm gecikmelerini temizler. |
| `GET` | `/breakpoints?jobId=…&optionId=…` | 0–365 gün için seçilen A/B/C/D seçeneğinin etkilerini gösterir. Seçenek verilmezse kurallara uygun en düşük maliyet izlenir. |
| `GET` | `/permit-areas` | Mobilde kullanılan sentetik kazı alanları. |

Demo akışı: `GET /plan` → `POST /delay` → `GET /options` → `POST /reset`.

## Hata yanıtı

Tüm hatalar aynı biçimdedir:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "body/days must be >= 1" } }
```

| HTTP | `code` | Ne zaman? |
| ---: | --- | --- |
| 400 | `VALIDATION_ERROR` | İstek gövdesi ya da sorgu şemaya uymuyor. Örneğin alan eksik, tip yanlış veya `days` 1–365 aralığının dışında. |
| 400 | `BAD_REQUEST` | Gövde geçerli ama anlamsız, örneğin bilinmeyen `jobId`. |
| 404 | `NOT_FOUND` | Böyle bir yol yok. |
| 500 | `INTERNAL_ERROR` | Sunucu hatası. Mesaj her zaman `Internal Server Error`. |

`message` geliştirici içindir; kullanıcıya göstermek için `code` kullanın.

## GET /health

```bash
curl localhost:3000/health
```

```json
{ "status": "ok" }
```

## GET /plan

İlk planı (`plan`) ve bu plandaki iş tanımlarını (`jobs`) döndürür. `plan.jobs` içindeki her kayıt `jobId` ile üstteki bir işe bağlanır. Yanıtta ayrıca işlerin referans verdiği `streets` ve `agencies`, seçeneklere katılabilen `futureJobs`, gün sıfırın ISO tarihi `startDate`, önerilen gecikme veya `null` değeri `suggestedDelay` ve mobil demo projeksiyonları `streetScenarios` vardır. Aktif gecikme bu yanıtı değiştirmez.

```bash
curl localhost:3000/plan
```

Aşağıdaki örnekte listeler kısaltılmıştır. Plan toplamları tüm ilk plana aittir.

```json
{
  "streets": [{ "id": "demo-sokak", "name": "Fevzi Paşa Caddesi" }],
  "agencies": [{ "id": "su-kanalizasyon", "name": "Duru Pınar Su ve Kanalizasyon İdaresi" }],
  "futureJobs": [
    { "id": "fiber-genisleme", "streetId": "demo-sokak", "agencyId": "telekom", "type": "Fiber hat genişletme", "depth": "shallow", "depthMeters": 0.5, "durationDays": 2, "cost": 60000, "urgent": false, "plannedDay": 150 }
  ],
  "startDate": "2026-11-14",
  "suggestedDelay": { "jobId": "icme-suyu", "days": 6 },
  "streetScenarios": [{ "roadId": "fevzi-pasa-caddesi", "startedDaysAgo": 4, "delayed": true }],
  "jobs": [
    { "id": "dogalgaz-ariza", "streetId": "demo-sokak", "agencyId": "dogalgaz", "type": "Doğalgaz arıza onarımı", "depth": "shallow", "depthMeters": 0.8, "durationDays": 1, "cost": 20000, "urgent": true },
    { "id": "icme-suyu", "streetId": "demo-sokak", "agencyId": "su-kanalizasyon", "type": "İçme suyu hattı", "depth": "deep", "depthMeters": 1.5, "durationDays": 5, "cost": 300000, "urgent": false },
    { "id": "kanalizasyon", "streetId": "demo-sokak", "agencyId": "su-kanalizasyon", "type": "Kanalizasyon hattı", "depth": "deep", "depthMeters": 2, "durationDays": 4, "cost": 250000, "urgent": false },
    { "id": "elektrik", "streetId": "demo-sokak", "agencyId": "elektrik", "type": "Elektrik kablosu", "depth": "shallow", "depthMeters": 1, "durationDays": 3, "cost": 120000, "urgent": false },
    { "id": "fiber", "streetId": "demo-sokak", "agencyId": "telekom", "type": "Fiber hat", "depth": "shallow", "depthMeters": 0.5, "durationDays": 2, "cost": 60000, "urgent": false },
    { "id": "asfalt", "streetId": "demo-sokak", "agencyId": "belediye", "type": "Nihai asfalt", "depth": "surface", "depthMeters": 0.1, "durationDays": 2, "cost": 150000, "urgent": false, "finalAsphalt": true }
  ],
  "plan": {
    "jobs": [
      { "jobId": "dogalgaz-ariza", "startDay": 0, "endDay": 1 },
      { "jobId": "icme-suyu", "startDay": 1, "endDay": 6 },
      { "jobId": "kanalizasyon", "startDay": 6, "endDay": 10 },
      { "jobId": "elektrik", "startDay": 10, "endDay": 13 },
      { "jobId": "fiber", "startDay": 13, "endDay": 15 },
      { "jobId": "asfalt", "startDay": 15, "endDay": 17 }
    ],
    "finishDay": 17,
    "excavationCount": 1,
    "cost": 950000
  }
}
```

İsteğe bağlı iş alanları (`dependsOn`, `finalAsphalt`, `plannedDay`) değer taşıdıklarında gelir. D seçeneğindeki iş kimlikleri için `futureJobs` listesini de kullanın.

## POST /delay

Bir işin ilk plandaki başlangıcını `days` gün erteler. `Delay` gövdesinde `jobId` boş olmayan bir iş kimliği, `days` ise 1 ile 365 arasında bir tam sayıdır. Yeni bir gecikme öncekinin yerini alır.

Yanıt, yeniden planlamadan önceki **bozulan planı** gösterir: `jobs` ilk planın yalnızca geciken iş kaydırılmış hâlidir (`ScheduledJob[]`, toplamlar yoktur). `conflicts`, kaydırılan işin aynı sokakta artık çakıştığı işleri listeler.

```bash
curl -X POST localhost:3000/delay \
  -H 'content-type: application/json' \
  -d '{"jobId":"icme-suyu","days":6}'
```

```json
{
  "delay": { "jobId": "icme-suyu", "days": 6 },
  "jobs": [
    { "jobId": "dogalgaz-ariza", "startDay": 0, "endDay": 1 },
    { "jobId": "icme-suyu", "startDay": 7, "endDay": 12 },
    { "jobId": "kanalizasyon", "startDay": 6, "endDay": 10 },
    { "jobId": "elektrik", "startDay": 10, "endDay": 13 },
    { "jobId": "fiber", "startDay": 13, "endDay": 15 },
    { "jobId": "asfalt", "startDay": 15, "endDay": 17 }
  ],
  "conflicts": [
    { "jobId": "icme-suyu", "withJobId": "kanalizasyon" },
    { "jobId": "icme-suyu", "withJobId": "elektrik" }
  ]
}
```

Hatalar (durum değişmez):

| İstek gövdesi | HTTP | Yanıt |
| --- | ---: | --- |
| `{"jobId":"yok","days":4}` | 400 | `{"error":{"code":"BAD_REQUEST","message":"Unknown job: yok"}}` |
| `{"jobId":"icme-suyu","days":0}` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"body/days must be >= 1"}}` |
| `{"jobId":"icme-suyu"}` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"body must have required property 'days'"}}` |

## GET /options

Aktif gecikme için yeniden hesaplanmış seçenekleri döndürür (`Option[]`). Her seçenek kendi planını, bitiş gününü, ilk plana göre gecikme gününü (`delayDays`), kazı sayısını, tahmini maliyetini, kural ihlallerini (`violations`), kullanıcıya gösterilecek gerekçeyi (`rationale`) ve kış kazı yasağı yüzünden bahara kayan iş olup olmadığını (`winterBan`) taşır. `winterBan` doğruysa `delayDays` yasak sonrasına kadar süren gerçek gecikmedir ve gerekçe "kış yasağına girdi" der. Seçenekler `id` sırasıyla gelir. B seçeneği yalnızca derin hat önce kuralının istisnasını gerçekten kullanıyorsa (yani `violations` boş değilse) gelir; aksi hâlde C ile aynı olacağı için atlanır. D seçeneği, gecikmeli işin sokağında ileri tarihli bir iş (`futureJobs`) varsa ve onu öne çekmek bir kazıyı ortadan kaldırıyorsa gelir; plana o işi de katar ve gerekçede kazı ile TL tasarrufunu yazar. Bu yüzden dizi bir ile dört eleman arasında olabilir. Nasıl hesaplandıkları için [planlama algoritması](planner-algorithm.md) belgesine bakın.

Gecikme yokken karşılaştırılacak bir şey yoktur:

```bash
curl localhost:3000/options
```

```json
{ "delay": null, "options": [] }
```

`POST /delay` ile `{"jobId":"icme-suyu","days":6}` gönderildikten sonra:

```json
{
  "delay": { "jobId": "icme-suyu", "days": 6 },
  "options": [
    {
      "id": "A",
      "title": "Bekle, sırayı koru",
      "plan": {
        "jobs": [
          { "jobId": "dogalgaz-ariza", "startDay": 0, "endDay": 1 },
          { "jobId": "icme-suyu", "startDay": 7, "endDay": 12 },
          { "jobId": "kanalizasyon", "startDay": 12, "endDay": 16 },
          { "jobId": "elektrik", "startDay": 107, "endDay": 110 },
          { "jobId": "fiber", "startDay": 110, "endDay": 112 },
          { "jobId": "asfalt", "startDay": 112, "endDay": 114 }
        ],
        "finishDay": 114,
        "excavationCount": 3,
        "cost": 2070000
      },
      "finishDay": 114,
      "delayDays": 97,
      "excavationCount": 3,
      "cost": 2070000,
      "violations": [],
      "rationale": "İçme suyu hattı hazır olana kadar (7. gün) beklenir, iş sırası korunur. Kurallara uygundur. Elektrik kablosu, Fiber hat, Nihai asfalt kış yasağına girdi ve 107. güne kaydı; gerçek gecikme 97 gün. Geçici kapatma nedeniyle 2 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 114. gün (ilk plana göre +97 gün), 3 kazı, tahmini maliyet 2.070.000 TL.",
      "winterBan": true
    },
    {
      "id": "B",
      "title": "Doğrulanmamış B: sığ hatları öne al",
      "plan": {
        "jobs": [
          { "jobId": "dogalgaz-ariza", "startDay": 0, "endDay": 1 },
          { "jobId": "kanalizasyon", "startDay": 1, "endDay": 5 },
          { "jobId": "elektrik", "startDay": 5, "endDay": 8 },
          { "jobId": "icme-suyu", "startDay": 8, "endDay": 13 },
          { "jobId": "fiber", "startDay": 13, "endDay": 15 },
          { "jobId": "asfalt", "startDay": 15, "endDay": 17 }
        ],
        "finishDay": 17,
        "excavationCount": 1,
        "cost": 950000
      },
      "finishDay": 17,
      "delayDays": 0,
      "excavationCount": 1,
      "cost": 950000,
      "violations": [
        {
          "rule": "deep-first",
          "jobId": "elektrik",
          "message": "Sığ hat (Elektrik kablosu), derin hattan (İçme suyu hattı) önce yapılıyor."
        }
      ],
      "rationale": "Bekleme süresinde şu işler İçme suyu hattı işinden önce yapılır: Kanalizasyon hattı, Elektrik kablosu. Derin hat önce kuralına istisnadır: derin kazının yeni döşenen sığ hatlara zarar vermeyeceği sahada doğrulanmadan uygulanmamalıdır. Bitiş: 17. gün (ilk plana göre +0 gün), 1 kazı, tahmini maliyet 950.000 TL.",
      "winterBan": false
    },
    {
      "id": "C",
      "title": "Kurallara uygun yeniden sırala",
      "plan": {
        "jobs": [
          { "jobId": "dogalgaz-ariza", "startDay": 0, "endDay": 1 },
          { "jobId": "kanalizasyon", "startDay": 1, "endDay": 5 },
          { "jobId": "icme-suyu", "startDay": 7, "endDay": 12 },
          { "jobId": "elektrik", "startDay": 12, "endDay": 15 },
          { "jobId": "fiber", "startDay": 15, "endDay": 17 },
          { "jobId": "asfalt", "startDay": 107, "endDay": 109 }
        ],
        "finishDay": 109,
        "excavationCount": 3,
        "cost": 2020000
      },
      "finishDay": 109,
      "delayDays": 92,
      "excavationCount": 3,
      "cost": 2020000,
      "violations": [],
      "rationale": "Bekleme süresi kurallara uyan işlerle doldurulur: Kanalizasyon hattı. Kurallara uygundur. Nihai asfalt kış yasağına girdi ve 107. güne kaydı; gerçek gecikme 92 gün. Geçici kapatma nedeniyle 2 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 109. gün (ilk plana göre +92 gün), 3 kazı, tahmini maliyet 2.020.000 TL.",
      "winterBan": true
    },
    {
      "id": "D",
      "title": "İleri tarihli işi öne çek, aynı hendeği kullan",
      "plan": {
        "jobs": [
          { "jobId": "dogalgaz-ariza", "startDay": 0, "endDay": 1 },
          { "jobId": "kanalizasyon", "startDay": 1, "endDay": 5 },
          { "jobId": "icme-suyu", "startDay": 7, "endDay": 12 },
          { "jobId": "elektrik", "startDay": 12, "endDay": 15 },
          { "jobId": "fiber", "startDay": 15, "endDay": 17 },
          { "jobId": "fiber-genisleme", "startDay": 107, "endDay": 109 },
          { "jobId": "asfalt", "startDay": 109, "endDay": 111 }
        ],
        "finishDay": 111,
        "excavationCount": 3,
        "cost": 2100000
      },
      "finishDay": 111,
      "delayDays": 94,
      "excavationCount": 3,
      "cost": 2100000,
      "violations": [],
      "rationale": "Fiber hat genişletme (150. gün planlı) öne çekilir, İçme suyu hattı gecikmesiyle açılan hendekte yapılır: 1 kazı ve 55.000 TL tasarruf. Kurallara uygundur. Fiber hat genişletme, Nihai asfalt kış yasağına girdi ve 107. güne kaydı; gerçek gecikme 94 gün. Geçici kapatma nedeniyle 2 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 111. gün (ilk plana göre +94 gün), 3 kazı, tahmini maliyet 2.100.000 TL.",
      "winterBan": true
    }
  ]
}
```

`violations` boş değilse seçenek bir kuralı çiğner; arayüz bunu açıkça göstermelidir. `rule` değerleri: `urgent-first`, `deep-first`, `asphalt-last`, `dependency`.

## POST /jobs

`streetId`, `agencyId` veya `agencyName`, `type`, `depth`, `durationDays` ve `cost` ile iş oluşturur. `startDay`, `depthMeters`, `urgent`, `finalAsphalt` ve `plannedDay` isteğe bağlıdır. Başarılı yanıt, seçilen sokağın plan verisini HTTP 201 ile döndürür.

## POST /reset

Aktif gecikmeyi temizler ve `GET /plan` ile aynı yanıtı (işler ve ilk plan) döndürür. Bu sayede demo sunucu yeniden başlatılmadan tekrar oynatılabilir. Sonrasında `GET /options` yine `{ "delay": null, "options": [] }` döner. Gövdeye `streetId` ve isteğe bağlı `jobId` gönderilebilir. Sokak belirtilirse yalnız o sokağın kayıtları etkilenir.

```bash
curl -X POST localhost:3000/reset
```

Yanıt için [GET /plan](#get-plan) örneğine bakın.

## GET /breakpoints

Erken uyarı: verilen iş 0–365 gün gecikirse plan ne olur? Sonucun değiştiği yerler aralık (`bands`) olarak döner. Her aralıkta `fromDays`, `toDays` (dahil), `kind` (`absorbed`, `delayed`, `extra-digs`, `winter-ban`, `unavailable`), `extraDigs` (yalnızca `extra-digs` için ek kazı sayısı, diğerlerinde 0) ve kullanıcıya gösterilecek `label` vardır. Aktif gecikmeden bağımsızdır. Nasıl hesaplandığı için [planlama algoritması](planner-algorithm.md#kırılma-noktaları-findbreakpointsjobs-jobid-ban-maxdays--60) belgesine bakın.

```bash
curl 'localhost:3000/breakpoints?jobId=icme-suyu'
```

```json
{
  "jobId": "icme-suyu",
  "maxDays": 365,
  "bands": [
    { "fromDays": 0, "toDays": 4, "kind": "absorbed", "extraDigs": 0, "label": "Plan esner" },
    { "fromDays": 5, "toDays": 105, "kind": "winter-ban", "extraDigs": 0, "label": "Kış yasağına girer, iş bahara kalır" },
    { "fromDays": 106, "toDays": 365, "kind": "extra-digs", "extraDigs": 1, "label": "+1 kazı" }
  ]
}
```

Hatalar:

| İstek | HTTP | Yanıt |
| --- | ---: | --- |
| `/breakpoints?jobId=yok` | 400 | `{"error":{"code":"BAD_REQUEST","message":"Unknown job: yok"}}` |
| `/breakpoints` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"querystring must have required property 'jobId'"}}` |
