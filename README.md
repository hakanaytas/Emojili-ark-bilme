# 🎵 Emojiyle Şarkıyı Bil

2 kişilik, online, mobil öncelikli emoji-şarkı tahmin oyunu. Vanilla HTML/CSS/JS + Firebase Firestore.

## Kurulum

1. Bu klasörü olduğu gibi GitHub reposuna yükle (index.html ana klasörde).
2. **Firebase config'i kontrol et:** `firebase-config.js` içindeki bilgiler senin verdiğin
   `acikartirma-e652c` projesine ait. Bu proje için ayrı bir Firebase projesi kullanmanı
   öneririm — Firebase Console'dan yeni proje aç, Firestore Database'i (test modunda) etkinleştir,
   Web App ekle ve config bilgilerini `firebase-config.js` içine yapıştır.
3. Firestore Rules kısmına şunu ekle (basit/test amaçlı):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /rooms/{roomId} {
      allow read, write: if true;
    }
    match /customSongs/{songId} {
      allow read, write: if true;
    }
  }
}
```

4. GitHub Pages ile yayınla: Repo Settings → Pages → main branch → `/ (root)`.

## Dosya yapısı

```
emoji-sarki-oyunu/
├── index.html          → Tüm ekranlar (ana menü, bekleme, oyun, tur sonu, sonuç)
├── style.css            → Outline tema, mobil öncelikli responsive tasarım
├── script.js             → Oyun mantığı + Firestore senkronizasyonu
├── firebase-config.js  → Firebase başlatma
├── songs.js               → 50 şarkılık sabit emoji veri seti
└── manifest.json         → Mobilde "ana ekrana ekle" desteği
```

## Notlar

- Şarkı listesi Firebase'e yazılmaz, sadece `songs.js` içinde istemci tarafında tutulur.
- Firestore'a sadece: oda oluşturma/katılma, hazır olma, doğru cevap, pas, tur geçişi ve
  ~8 saniyede bir "bağlantı nabzı" (heartbeat) yazılır. Saniyelik geri sayım tamamen
  istemci tarafında (yerel saat ile) çalışır.
- Sayfa yenilenirse `localStorage`'daki oturum bilgisiyle otomatik olarak aynı odaya/role
  yeniden bağlanmaya çalışılır.
- Tur sayısı oda kurulurken 10 veya 20 olarak seçilebilir.

Hakan Aytaş CodeBug yapımıdır.
