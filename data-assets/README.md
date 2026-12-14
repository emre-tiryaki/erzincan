# Erzincan Merkez yol verisi

`erzincan-roads.json` dosyası, 14 Aralık 2026 tarihli OpenStreetMap verisinden hazırlanmıştır. Erzincan Merkez [idari sınır ilişkisi 1754243](https://www.openstreetmap.org/relation/1754243) kullanılmıştır. Dosya 5.434 OSM yol parçasından türetilen 5.262 seçilebilir yol kaydı içerir. İsimsiz yollar, servis yolları ve kırsal yollar da kaydedilmiştir. Kapsam, kaynak anlık görüntüsünde haritalanmış yollarla sınırlıdır.

Yol verisi © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) lisanslıdır. Kazı işleri, kurumlar, maliyetler ve ruhsat örneği ayrı sentetik planlama kayıtlarıdır.

Kaynak Overpass sorgusu:

```
[out:json][timeout:55];
rel(1754243)->.r;
.r map_to_area->.a;
(way["highway"](area.a);.r;);
out geom;
```

Sorgu çıktısı ve Shapely 2 ile dosya yeniden üretilebilir.

```sh
python scripts/import_erzincan_roads.py overpass-result.json data-assets/erzincan-roads.json
```

Backend, dosyayı SQLite geçişi sırasında bir kez yükler. Uygulama sorguları SQLite'ı kullanır. Veri dosyasını değiştirmek mevcut sıra ve atamaları kendiliğinden güncellemez.
