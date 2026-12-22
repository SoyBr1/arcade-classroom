// Copia aquí la configuración pública de Firebase Console > Project settings > Your apps.
// Los valores apiKey/projectId identifican el proyecto; las reglas Firebase protegen los datos.
window.ARCADE_FIREBASE_CONFIG = {
  apiKey: "REEMPLAZAR_API_KEY",
  authDomain: "REEMPLAZAR_PROJECT_ID.firebaseapp.com",
  databaseURL: "REEMPLAZAR_DATABASE_URL",
  projectId: "REEMPLAZAR_PROJECT_ID",
  appId: "REEMPLAZAR_APP_ID"
};

window.ARCADE_FIREBASE_CONFIGURED = Object.values(window.ARCADE_FIREBASE_CONFIG)
  .every(value => value && !String(value).startsWith("REEMPLAZAR"));
