Arcade Classroom - versión cloud
La interfaz sigue siendo estática y funciona en GitHub Pages. Firebase Authentication guarda las cuentas y Firebase Realtime Database comparte perfiles, puntos, sanciones y paquetes de salas entre Chromebooks. Los jugadores abren un enlace en Chrome y no instalan nada.
Archivos
- index.html: interfaz, autenticación, ranking, panel administrativo y flujo de minijuegos.
- cloud-peer.js: transporte compatible con la interfaz PeerJS, respaldado por Firebase RTDB. Ya no requiere PeerJS ni conexión P2P entre Chromebooks.
- firebase-config.js: configuración pública de la aplicación Firebase (rellenar antes de publicar).
- database.rules.json: reglas de acceso y validación de Firebase RTDB.
- ajedrez.js: tablero animado, arrastrar y soltar, elección de coronación, historial, relojes y bot con búsqueda minimax.
- pinturillo.js, gartic.js: minijuegos existentes.
Antes de publicar
Sigue CONFIGURACION_FIREBASE.md. Sin el proyecto Firebase y sus reglas, la aplicación queda bloqueada intencionalmente y no guarda datos localmente.
Notas
- El primer administrador es una cuenta normal de Firebase Authentication. Su UID se autoriza desde Firebase Console en /admins/{UID}: true; las reglas impiden que una cuenta se autoconceda permisos.
- Registra esa cuenta antes de compartir el enlace. Usuario sugerido: arcade_admin. La contraseña inicial propuesta es ArcadeAdmin-7K4m-2026!; cámbiala si la vas a compartir o si ya la usaste en otro lugar.
- Los nombres y contraseñas de las antiguas cuentas demo no se migran desde localStorage. Crea cuentas nuevas en la nube.
- El email de Firebase se genera internamente a partir del nombre y el ID del proyecto; por eso no hay recuperación de contraseña por correo. El dueño puede eliminar y volver a crear una cuenta desde el panel, pero el historial de puntos asociado a la identidad anterior no se traslada automáticamente.
- Las puntuaciones que se obtienen durante un minijuego se originan en el cliente que coordina esa partida. Las reglas bloquean cambios arbitrarios a datos de otros usuarios y limitan las actualizaciones propias, aunque no hay un servidor que verifique cada jugada. El ranking no debe usarse como dinero ni como premio de valor.
