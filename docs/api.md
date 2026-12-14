# API

Fastify sunucusu ([backend/](../backend/)) varsayılan olarak `http://localhost:3000` adresinde çalışır (`PORT` ile değiştirilebilir). CORS yalnızca `CORS_ORIGIN` adresine izin verir; varsayılan `http://localhost:5173`. Giriş yoktur.

Alanların anlamları ve TypeScript tipleri için [veri modeli](data-model.md) belgesine ve [shared/types.ts](../shared/types.ts) dosyasına bakın. Önemli notlar:

- Günler, planın başlangıcından itibaren sıfırdan sayılan gün indeksleridir. `endDay` hariçtir: `startDay: 1, endDay: 6` işin 1–5. günlerde sürdüğünü gösterir. Takvim tarihine çevirmek arayüzün işidir.
- Tutarlar TL cinsindendir ve sentetiktir.
- Sunucu tek bir demo durumunu bellekte tutar: ilk plan ve aktif gecikme. Sunucu yeniden başlarsa gecikme silinir.
- Sonuçlar yalnızca öneridir; karar ve izin AYKOME'dedir.

## Uç noktalar

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/health` | Sunucu ayakta mı? |
| `GET` | `/plan` | Demo işleri ve ilk plan. |
| `POST` | `/delay` | Gecikmeyi kaydeder, bozulan planı ve çakışmaları döndürür. |
| `GET` | `/options` | Aktif gecikme için A/B/C seçenekleri. |
| `POST` | `/reset` | Gecikmeyi temizler, ilk planı döndürür. |

Demo akışı: `GET /plan` → `POST /delay` → `GET /options` → `POST /reset`.

## Hata yanıtı

Tüm hatalar aynı biçimdedir:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "body/days must be >= 1" } }
```

| HTTP | `code` | Ne zaman? |
| ---: | --- | --- |
| 400 | `VALIDATION_ERROR` | İstek gövdesi şemaya uymuyor. Örneğin alan eksik, tip yanlış veya `days` 1–14 aralığının dışında. |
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

Demo işlerini (`jobs`, `Job[]`) ve ilk planı (`plan`, `Plan`) döndürür. `plan.jobs` içindeki her kayıt `jobId` ile üstteki bir işe bağlanır. Aktif gecikme bu yanıtı değiştirmez.

```bash
curl localhost:3000/plan
```

```json
{
  "jobs": [
    { "id": "dogalgaz-ariza", "streetId": "demo-sokak", "agencyId": "dogalgaz", "type": "Doğalgaz arıza onarımı", "depth": "shallow", "durationDays": 1, "cost": 20000, "urgent": true },
    { "id": "icme-suyu", "streetId": "demo-sokak", "agencyId": "su-kanalizasyon", "type": "İçme suyu hattı", "depth": "deep", "durationDays": 5, "cost": 300000, "urgent": false },
    { "id": "kanalizasyon", "streetId": "demo-sokak", "agencyId": "su-kanalizasyon", "type": "Kanalizasyon hattı", "depth": "deep", "durationDays": 4, "cost": 250000, "urgent": false },
    { "id": "elektrik", "streetId": "demo-sokak", "agencyId": "elektrik", "type": "Elektrik kablosu", "depth": "shallow", "durationDays": 3, "cost": 120000, "urgent": false },
    { "id": "fiber", "streetId": "demo-sokak", "agencyId": "telekom", "type": "Fiber hat", "depth": "shallow", "durationDays": 2, "cost": 60000, "urgent": false },
    { "id": "asfalt", "streetId": "demo-sokak", "agencyId": "belediye", "type": "Nihai asfalt", "depth": "surface", "durationDays": 2, "cost": 150000, "urgent": false, "finalAsphalt": true }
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

İsteğe bağlı alanlar (`dependsOn`, `finalAsphalt`) yalnızca değer taşıdıklarında gelir.

## POST /delay

Bir işin ilk plandaki başlangıcını `days` gün erteler. `Delay` gövdesinde `jobId` boş olmayan bir iş kimliği, `days` ise 1 ile 14 arasında bir tam sayıdır. Yeni bir gecikme öncekinin yerini alır.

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

Aktif gecikme için yeniden hesaplanmış seçenekleri döndürür (`Option[]`). Her seçenek kendi planını, bitiş gününü, ilk plana göre gecikme gününü (`delayDays`), kazı sayısını, tahmini maliyetini, kural ihlallerini (`violations`) ve kullanıcıya gösterilecek gerekçeyi (`rationale`) taşır. Seçenekler `id` sırasıyla gelir. B seçeneği yalnızca derin hat önce kuralının istisnasını gerçekten kullanıyorsa (yani `violations` boş değilse) gelir; aksi hâlde C ile aynı olacağı için atlanır. Bu yüzden dizi iki veya üç elemanlı olabilir. Nasıl hesaplandıkları için [planlama algoritması](planner-algorithm.md) belgesine bakın.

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
          { "jobId": "elektrik", "startDay": 16, "endDay": 19 },
          { "jobId": "fiber", "startDay": 19, "endDay": 21 },
          { "jobId": "asfalt", "startDay": 21, "endDay": 23 }
        ],
        "finishDay": 23,
        "excavationCount": 2,
        "cost": 1085000
      },
      "finishDay": 23,
      "delayDays": 6,
      "excavationCount": 2,
      "cost": 1085000,
      "violations": [],
      "rationale": "İçme suyu hattı hazır olana kadar (7. gün) beklenir, iş sırası korunur. Kurallara uygundur. Geçici kapatma nedeniyle 1 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 23. gün (ilk plana göre +6 gün), 2 kazı, tahmini maliyet 1.085.000 TL."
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
      "rationale": "Bekleme süresinde şu işler İçme suyu hattı işinden önce yapılır: Kanalizasyon hattı, Elektrik kablosu. Derin hat önce kuralına istisnadır: derin kazının yeni döşenen sığ hatlara zarar vermeyeceği sahada doğrulanmadan uygulanmamalıdır. Bitiş: 17. gün (ilk plana göre +0 gün), 1 kazı, tahmini maliyet 950.000 TL."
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
      "rationale": "Bekleme süresi kurallara uyan işlerle doldurulur: Kanalizasyon hattı. Kurallara uygundur. Geçici kapatma nedeniyle 1 ek kazı ve yeniden asfaltlama gerekir. Bitiş: 19. gün (ilk plana göre +2 gün), 2 kazı, tahmini maliyet 1.045.000 TL."
    }
  ]
}
```

`violations` boş değilse seçenek bir kuralı çiğner; arayüz bunu açıkça göstermelidir. `rule` değerleri: `urgent-first`, `deep-first`, `asphalt-last`, `dependency`.

## POST /reset

Aktif gecikmeyi temizler ve `GET /plan` ile aynı yanıtı (işler ve ilk plan) döndürür. Bu sayede demo sunucu yeniden başlatılmadan tekrar oynatılabilir. Sonrasında `GET /options` yine `{ "delay": null, "options": [] }` döner. Gövde gerekmez.

```bash
curl -X POST localhost:3000/reset
```

Yanıt için [GET /plan](#get-plan) örneğine bakın.
