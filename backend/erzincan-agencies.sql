-- Seed for backend/data/demo.sqlite. IDs distinguish agencies by infrastructure category.
INSERT INTO agencies (id, name) VALUES
  ('dogalgaz-enerya', 'Enerya Erzincan Gaz Dağıtım A.Ş.'),
  ('dogalgaz-botas', 'BOTAŞ Erzincan Kompresör İstasyonu'),
  ('su-kanalizasyon-belediye', 'Erzincan Belediyesi Su ve Kanalizasyon Müdürlüğü'),
  ('su-kanalizasyon-il-ozel-idaresi', 'Erzincan İl Özel İdaresi Su ve Kanal Hizmetleri Müdürlüğü'),
  ('su-isleri-dsi', 'DSİ 82. Şube Müdürlüğü'),
  ('elektrik-kablosu-aras', 'Aras Elektrik Dağıtım A.Ş.'),
  ('elektrik-kablosu-teias', 'TEİAŞ Erzincan OSB Trafo Merkezi'),
  ('telekom-turk-telekom', 'Türk Telekom Erzincan İl Müdürlüğü'),
  ('su-kanalizasyon-elektrik-erzincan-osb', 'Erzincan Organize Sanayi Bölge Müdürlüğü'),
  ('su-elektrik-telekom-erzincan-tdiosb', 'Erzincan Tarıma Dayalı İhtisas Organize Sanayi Bölgesi')
ON CONFLICT(id) DO NOTHING;
