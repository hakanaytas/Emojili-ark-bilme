// firebase-config.js
//
// ⚠️ ÖNEMLİ NOT: Aşağıdaki config, paylaştığın "acikartirma-e652c" adlı Firebase
// projesine ait görünüyor. Bu oyun için AYRI (veya en azından Firestore'u açık ve
// güvenlik kurallarını bu oyuna göre ayarlanmış) bir Firebase projesi kullanmanı
// öneririm. Kendi projenin bilgileriyle bu bloğu güncelleyebilirsin.
//
// Firestore Console > Rules kısmına örnek (basit, herkese açık test kuralı):
//
// rules_version = '2';
// service cloud.firestore {
//   match /databases/{database}/documents {
//     match /rooms/{roomId} {
//       allow read, write: if true;
//     }
//   }
// }
//
// Bu kural herkese açıktır (sadece test/hızlı yayın için). Prod için daha sıkı
// kurallar yazman önerilir.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCIG7PGmQkb0mLxxuhkB7CME0PXXnWhRLM",
  authDomain: "acikartirma-e652c.firebaseapp.com",
  projectId: "acikartirma-e652c",
  storageBucket: "acikartirma-e652c.firebasestorage.app",
  messagingSenderId: "700917362315",
  appId: "1:700917362315:web:be73f719130b673692ee8e",
  measurementId: "G-EQN67W9PPC"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
