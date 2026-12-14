# API

Fastify sunucusu ([backend/](../backend/)) varsayılan olarak `http://localhost:3000` adresinde çalışır (`PORT` ile değiştirilebilir). CORS yalnızca `CORS_ORIGIN` adresine izin verir; varsayılan `http://localhost:5173`. Giriş yoktur.

Alanların anlamları ve TypeScript tipleri için [veri modeli](data-model.md) belgesine ve [shared/types.ts](../shared/types.ts) dosyasına bakın. Önemli notlar:

- Günler, planın başlangıcından itibaren sıfırdan sayılan gün indeksleridir. `endDay` hariçtir: `startDay: 1, endDay: 6` işin 1–5. günlerde sürdüğünü gösterir. Takvim tarihine çevirmek arayüzün işidir.
- Tutarlar TL cinsindendir. Maliyet birim tutarları sentetiktir.
- API yalnızca veritabanındaki kayıtları döndürür. Yeni veritabanında yalnızca gerçek Erzincan sokakları vardır; iş ve kurum listeleri boş, `suggestedDelay` `null`'dır.
- Plan kayıtları ve tek aktif gecikme SQLite'ta saklanır. Aynı `DB_PATH` ile yeniden başlatıldığında gecikme korunur. Varsayılan dosya `backend/data/demo.sqlite` konumundadır.
- Sonuçlar yalnızca öneridir; karar ve izin AYKOME'dedir.

## Uç noktalar

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/health` | Sunucu ayakta mı? |
| `GET` | `/plan` | Demo işleri ve ilk plan. |
| `POST` | `/jobs` | Haritada tanımlanan işi veritabanına yazar, plan verisini döndürür. |
| `POST` | `/delay` | Gecikmeyi kaydeder, bozulan planı ve çakışmaları döndürür. Acil iş geciktirilemez. |
| `GET` | `/options` | Aktif gecikme için A/B/C/D seçenekleri ve elenen adaylar. |
| `POST` | `/reset` | Gecikmeyi temizler, ilk planı döndürür. |
| `GET` | `/breakpoints?jobId=…` | İş 0–60 gün gecikirse planın nasıl değiştiğini aralıklar hâlinde döndürür. |

Demo akışı: `GET /plan` → `POST /delay` → `GET /options` → `POST /reset`.

## Hata yanıtı

Tüm hatalar aynı biçimdedir:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "body/days must be >= 1" } }
```

| HTTP | `code` | Ne zaman? |
| ---: | --- | --- |
| 400 | `VALIDATION_ERROR` | İstek gövdesi ya da sorgu şemaya uymuyor. Örneğin alan eksik, tip yanlış veya `days` 1–14 aralığının dışında. |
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

İlk planı (`plan`) ve bu plandaki iş tanımlarını (`jobs`) döndürür. `plan.jobs` içindeki her kayıt `jobId` ile üstteki bir işe bağlanır. Yanıtta ayrıca çizgileriyle (`lines`, `[enlem, boylam]` noktaları) sokaklar `streets`, kurumlar `agencies`, seçeneklere katılabilen `futureJobs`, gün sıfırın ISO tarihi `startDate`, önerilen gecikme veya `null` değeri `suggestedDelay` ve varsa kış kazı yasağı `winterBan` (`{ startDay, endDay }`, plan günü; yoksa alan gönderilmez) vardır. `plan_settings` kaydı yoksa veritabanı açılırken bugünün tarihiyle (Türkiye saati) eklenir ve sonra sabit kalır; kış yasağı ve önerilen gecikme yoktur. Aktif gecikme bu yanıtı değiştirmez.

```bash
curl localhost:3000/plan
```

Aşağıdaki örnekte listeler kısaltılmıştır. Plan toplamları tüm ilk plana aittir.

```json
{
  "streets": [{ "id": "demo-sokak", "name": "Renkli Çakıl Sokağı", "lines": [[[39.746, 39.5], [39.746, 39.502]]] }],
  "agencies": [{ "id": "su-kanalizasyon", "name": "Duru Pınar Su ve Kanalizasyon İdaresi" }],
  "futureJobs": [
    { "id": "fiber-genisleme", "streetId": "demo-sokak", "agencyId": "telekom", "type": "Fiber hat genişletme", "depth": "shallow", "depthMeters": 0.5, "durationDays": 2, "cost": 60000, "urgent": false, "plannedDay": 150 }
  ],
  "startDate": "2026-11-09",
  "suggestedDelay": { "jobId": "icme-suyu", "days": 6 },
  "winterBan": { "startDay": 22, "endDay": 112 },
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

İsteğe bağlı iş alanları (`dependsOn`, `finalAsphalt`, `earliestDay`, `plannedDay`) değer taşıdıklarında gelir. D seçeneğindeki iş kimlikleri için `futureJobs` listesini de kullanın.

## POST /jobs

Web haritasında bir sokağa tanımlanan işi veritabanına yazar ve `GET /plan` ile aynı biçimde güncel plan verisini `201` ile döndürür. Kurum `agencyName` ile aranır; yoksa oluşturulur. İş kimliği türden üretilir (`icme-suyu-hatti`, `icme-suyu-hatti-2`). `earliestDay` verilirse iş ilk plana girer ama o günden önce başlamaz; harita, formda seçilen tarihi varsayılan olarak bu alanla gönderir. `plannedDay` verilirse iş ilk plana girmez, o günde ayrı kazıyla yapılacak ileri tarihli iş olur (`futureJobs`); harita bunu "Ayrı kazı olarak planla (ileri tarihli)" işaretliyken gönderir.

```bash
curl -X POST localhost:3000/jobs -H 'content-type: application/json' \
  -d '{"streetId":"fevzi-pasa-caddesi","agencyName":"Erzincan Belediyesi","type":"İçme suyu hattı","depth":"deep","depthMeters":1.5,"durationDays":5,"cost":300000,"urgent":false}'
```

Zorunlu alanlar: `streetId`, `agencyName`, `type`, `depth` (`deep`, `shallow`, `surface`), `durationDays` (1 veya üstü tam sayı), `cost` (0 veya üstü), `urgent`. İsteğe bağlı: `depthMeters` (hattın metre cinsinden derinliği, 0 veya üstü; harita bunu iş türünden gönderir), `finalAsphalt`, `earliestDay` ve `plannedDay` (0 veya üstü tam sayı).

| İstek | Durum | Yanıt |
| --- | --- | --- |
| Bilinmeyen `streetId` | 400 | `{"error":{"code":"BAD_REQUEST","message":"Unknown street: yok-sokak"}}` |
| Planlayıcının yerleştiremediği iş (ör. aynı sokağa ikinci nihai asfalt) | 400 | `BAD_REQUEST`, kayıt yazılmaz |
| `durationDays: 0` veya eksik alan | 400 | `VALIDATION_ERROR` |

## POST /jobs/preview

`POST /jobs` ile aynı gövdeyi alır ama işi **kaydetmez**: işi bir transaction içinde planlayıp geri alır ve işin plandaki yerini `200` ile döndürür. Harita formu bunu alanlar değiştikçe çağırır; seçilen tarihten sonra başlayacak işi ve kaydıracağı mevcut işleri kaydetmeden önce gösterir. `startDay`/`endDay` işin başlangıç ve (hariç) bitiş günüdür; `plannedDay` verilen ileri tarihli işte `startDay` o gündür. `shifted`, ilk plandaki başlangıcı bu iş yüzünden değişecek işleri listeler.

```bash
curl -X POST localhost:3000/jobs/preview -H 'content-type: application/json' \
  -d '{"streetId":"fevzi-pasa-caddesi","agencyName":"Erzincan Belediyesi","type":"İçme suyu hattı","depth":"deep","durationDays":5,"cost":300000,"urgent":false,"earliestDay":2}'
```

```json
{ "startDay": 5, "endDay": 10, "shifted": [{ "jobId": "fiber-hat", "fromDay": 3, "toDay": 10 }] }
```

Hatalar `POST /jobs` ile aynıdır: bilinmeyen sokak ve planlayıcının yerleştiremediği iş `400 BAD_REQUEST`, geçersiz gövde `400 VALIDATION_ERROR`.

## POST /demo

Jüri demosu için: [demo işlerini](../shared/test-data.ts) (doğalgaz arıza, içme suyu, kanalizasyon, elektrik, fiber, nihai asfalt ve ileri tarihli fiber genişletme) gerçek bir sokağa, Fevzi Paşa Caddesi'ne yazar. Demo başlangıç tarihini (2026-11-09) ve kış kazı yasağını (22.–112. gün) yazar, önerilen gecikmeyi su işi için 6 gün olarak ayarlar ve `GET /plan` ile aynı biçimde plan verisini `200` ile döndürür. Haritadaki "Demo verisini yükle" düğmesi bunu çağırır; düğme yalnızca veritabanında iş yokken görünür.

```bash
curl -X POST localhost:3000/demo
```

| İstek | Durum | Yanıt |
| --- | --- | --- |
| Veritabanında zaten iş var | 409 | `{"error":{"code":"NOT_EMPTY","message":"..."}}`, hiçbir şey yazılmaz |

## POST /delay

Bir işin ilk plandaki başlangıcını `days` gün erteler. `Delay` gövdesinde `jobId` boş olmayan bir iş kimliği, `days` ise 1 ile 14 arasında bir tam sayıdır. Yeni bir gecikme öncekinin yerini alır. Acil iş (`urgent`) ertelenmez kuralı gereği acil işin gecikmesi `400` ile reddedilir; Gecikme panelinin iş listesinde acil işler yoktur; sayfa başlığında bir sokak seçiliyse liste yalnız o sokağın işlerini gösterir.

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
| `{"jobId":"dogalgaz-ariza","days":3}` | 400 | `{"error":{"code":"BAD_REQUEST","message":"Urgent job cannot be delayed: dogalgaz-ariza"}}` |
| `{"jobId":"icme-suyu","days":0}` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"body/days must be >= 1"}}` |
| `{"jobId":"icme-suyu"}` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"body must have required property 'days'"}}` |

## GET /options

Aktif gecikme için yeniden hesaplanmış seçenekleri döndürür (`Option[]`). Her seçenek kendi planını, bitiş gününü, ilk plana göre gecikme gününü (`delayDays`), kazı sayısını, tahmini maliyetini, kural ihlallerini (`violations`), kullanıcıya gösterilecek gerekçeyi (`rationale`) ve kış kazı yasağı yüzünden bahara kayan iş olup olmadığını (`winterBan`) taşır. `winterBan` doğruysa `delayDays` yasak sonrasına kadar süren gerçek gecikmedir ve gerekçe "kış yasağına girdi" der. Seçenekler `id` sırasıyla gelir. B seçeneği yalnızca derin hat önce kuralının istisnasını gerçekten kullanıyorsa (yani `violations` boş değilse) gelir; aksi hâlde C ile aynı olacağı için atlanır. D seçeneği, gecikmeli işin sokağında ileri tarihli bir iş (`demoFutureJobs`) varsa ve onu öne çekmek bir kazıyı ortadan kaldırıyorsa gelir; plana o işi de katar ve gerekçede kazı ile TL tasarrufunu yazar. A dışındaki seçenekler `decideBy` alanını taşır: seçeneğin A'dan farklı başlayan ilk işinden bir gün öncesi (gün indeksi, en az 0). Bu günden sonra karar verilirse seçenek uygulanamaz; kartta "Son karar günü" olarak gösterilir. Yalnızca D, TL tasarrufunu ayrıca `savings` alanında taşır: ileri tarihli işler ayrı kazıyla yapılsaydı toplamın ne kadar fazla olacağı. D'nin `cost` değeri öne çekilen işin bedelini de içerir. Bu yüzden dizi bir ile dört eleman arasında olabilir. Dönmeyen her aday `excluded` dizisinde `{ id, reason }` olarak, kısa Türkçe nedeniyle gelir (`id` sırasıyla). Seçenekler sayfası yalnızca bir seçenek kaldığında bunları "Neden tek seçenek?" başlığı altında listeler. `streetIds`, gecikmenin kendi planında çakışma (aynı sokakta üst üste binen iş, bkz. `POST /delay` `conflicts`) oluşturduğu sokaklardır. Seçenekler sayfası seçenekleri yalnızca bu sokaklar için, sokak adı başlığı altında ve o sokağın işleriyle gösterir; dizi boşsa seçenek kartı göstermez, "yeniden planlama gerekmiyor" der. Nasıl hesaplandıkları için [planlama algoritması](planner-algorithm.md) belgesine bakın.

Gecikme yokken karşılaştırılacak bir şey yoktur:

```bash
curl localhost:3000/options
```

```json
{ "delay": null, "options": [], "excluded": [], "streetIds": [] }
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
          { "jobId": "elektrik", "startDay": 16, "endDay": 19 },
          { "jobId": "fiber", "startDay": 19, "endDay": 21 },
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
      "rationale": "İçme suyu hattı hazır olana kadar (7. gün) beklenir, iş sırası korunur. Kurallara uygundur. Nihai asfalt kış yasağına girdi ve 112. güne kaydı; gerçek gecikme 97 gün. Geçici kapatma nedeniyle 2 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 114. gün (ilk plana göre +97 gün), 3 kazı, tahmini maliyet 2.070.000 TL.",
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
          { "jobId": "asfalt", "startDay": 17, "endDay": 19 }
        ],
        "finishDay": 19,
        "excavationCount": 2,
        "cost": 1045000
      },
      "finishDay": 19,
      "delayDays": 2,
      "excavationCount": 2,
      "cost": 1045000,
      "violations": [],
      "rationale": "Bekleme süresi kurallara uyan işlerle doldurulur: Kanalizasyon hattı. Kurallara uygundur. Geçici kapatma nedeniyle 1 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 19. gün (ilk plana göre +2 gün), 2 kazı, tahmini maliyet 1.045.000 TL.",
      "winterBan": false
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
          { "jobId": "fiber-genisleme", "startDay": 17, "endDay": 19 },
          { "jobId": "asfalt", "startDay": 19, "endDay": 21 }
        ],
        "finishDay": 21,
        "excavationCount": 2,
        "cost": 1125000
      },
      "finishDay": 21,
      "delayDays": 4,
      "excavationCount": 2,
      "cost": 1125000,
      "violations": [],
      "rationale": "Fiber hat genişletme (150. gün planlı) öne çekilir, İçme suyu hattı gecikmesiyle açılan hendekte yapılır: 1 kazı ve 55.000 TL tasarruf. Kurallara uygundur. Geçici kapatma nedeniyle 1 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 21. gün (ilk plana göre +4 gün), 2 kazı, tahmini maliyet 1.125.000 TL.",
      "winterBan": false,
      "savings": 55000
    }
  ],
  "excluded": [],
  "streetIds": ["demo-sokak"]
}
```

Tek seçenek kalan bir gecikmede, ör. `{"jobId":"fiber","days":3}` (ileri tarihli iş ve kış yasağı olmadan):

```json
"excluded": [
  { "id": "B", "reason": "Derin hat önce kuralına istisna gerekmiyor." },
  { "id": "C", "reason": "A ile aynı planı üretiyor." },
  { "id": "D", "reason": "Fiber hat işinin sokağında ileri tarihli iş yok." }
]
```

`violations` boş değilse seçenek bir kuralı çiğner; arayüz bunu açıkça göstermelidir. `rule` değerleri: `urgent-first`, `deep-first`, `asphalt-last`, `dependency`.

## POST /reset

Aktif gecikmeyi temizler ve `GET /plan` ile aynı yanıtı (işler ve ilk plan) döndürür. Bu sayede demo sunucu yeniden başlatılmadan tekrar oynatılabilir. Sonrasında `GET /options` yine `{ "delay": null, "options": [], "excluded": [], "streetIds": [] }` döner. Gövde gerekmez.

```bash
curl -X POST localhost:3000/reset
```

Yanıt için [GET /plan](#get-plan) örneğine bakın.

## GET /breakpoints

Erken uyarı: verilen iş 0–60 gün gecikirse plan ne olur? Sonucun değiştiği yerler aralık (`bands`) olarak döner. Her aralıkta `fromDays`, `toDays` (dahil), `kind` (`absorbed`, `extra-digs`, `winter-ban`), `extraDigs` (yalnızca `extra-digs` için ek kazı sayısı, diğerlerinde 0) ve kullanıcıya gösterilecek `label` vardır. Aktif gecikmeden bağımsızdır. Nasıl hesaplandığı için [planlama algoritması](planner-algorithm.md#kırılma-noktaları-findbreakpointsjobs-jobid-ban-maxdays--60) belgesine bakın.

```bash
curl 'localhost:3000/breakpoints?jobId=icme-suyu'
```

```json
{
  "jobId": "icme-suyu",
  "maxDays": 60,
  "bands": [
    { "fromDays": 0, "toDays": 4, "kind": "absorbed", "extraDigs": 0, "label": "Plan esner" },
    { "fromDays": 5, "toDays": 9, "kind": "extra-digs", "extraDigs": 1, "label": "+1 kazı" },
    { "fromDays": 10, "toDays": 60, "kind": "winter-ban", "extraDigs": 0, "label": "Kış yasağına girer, iş bahara kalır" }
  ]
}
```

Hatalar:

| İstek | HTTP | Yanıt |
| --- | ---: | --- |
| `/breakpoints?jobId=yok` | 400 | `{"error":{"code":"BAD_REQUEST","message":"Unknown job: yok"}}` |
| `/breakpoints` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"querystring must have required property 'jobId'"}}` |
