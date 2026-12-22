// Copia aquí la configuración pública de Firebase Console > Project settings > Your apps.
// Los valores apiKey/projectId identifican el proyecto; las reglas Firebase protegen los datos.
window.ARCADE_FIREBASE_CONFIG = {
  apiKey: "AIzaSyD7N9iBEpvvGF9rp1UOYwT5ryuD_yG-atQ",
  authDomain: "arcade-classroom-c0b35.firebaseapp.com",
  databaseURL: "https://arcade-classroom-c0b35-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "arcade-classroom-c0b35",
  storageBucket: "arcade-classroom-c0b35.firebasestorage.app",
  messagingSenderId: "63597931459",
  appId: "1:63597931459:web:cd0052a91a8aff3147eb76",
  measurementId: "G-4H4ML1MS10"
};

window.ARCADE_FIREBASE_CONFIGURED = Object.values(window.ARCADE_FIREBASE_CONFIG)
  .every(value => value && !String(value).startsWith("REEMPLAZAR"));
