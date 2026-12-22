Configuración de Firebase para GitHub Pages
Haz esta configuración una vez en la cuenta de Google propietaria del proyecto. Los amigos solo necesitarán abrir la URL de GitHub Pages; no instalarán nada.
1. Crear la app web de Firebase
1. Entra en Firebase Console y crea un proyecto.
2. En Project settings > Your apps, registra una aplicación web.
3. En Authentication > Sign-in method, habilita Email/Password.
4. En Authentication > Settings > Authorized domains, añade soybr1.github.io (o el dominio que use la web).
5. En Realtime Database, crea una base de datos. Elige la región y el modo bloqueado.
2. Poner la configuración pública en el sitio
Copia apiKey, authDomain, databaseURL, projectId y appId de la app web en firebase-config.js, sustituyendo cada valor REEMPLAZAR_.... La configuración web identifica el proyecto; las reglas de RTDB controlan el acceso. No coloques claves de servicio ni credenciales de administrador de Google en el repositorio.
3. Instalar las reglas cloud
En Firebase Console abre Realtime Database > Rules y sustituye las reglas por el contenido de database.rules.json. Pulsa Publish. No compartas la web mientras la base de datos siga en modo test o con reglas abiertas.

Las reglas dejan leer el ranking a usuarios autenticados, restringen perfiles y sanciones, reservan /admins para gestión desde Firebase Console y limitan las salas a jugadores autenticados sin sanción activa.
4. Subir los archivos a GitHub Pages
Pon index.html, ajedrez.js, pinturillo.js, gartic.js, cloud-peer.js, firebase-config.js y database.rules.json en la raíz del repositorio. Confirma que GitHub Pages publica la rama y carpeta correctas. No hay paso de compilación.

Abre la URL una vez y comprueba que debajo del formulario aparece Conectado a Firebase. Si muestra que falta configuración, vuelve al paso 2. Si Firebase devuelve PERMISSION_DENIED, revisa proveedor de autenticación, dominio autorizado y reglas.
5. Crear y autorizar la cuenta admin
Hazlo antes de compartir el enlace:
1. Desde el sitio ya conectado, crea la cuenta arcade_admin con la contraseña inicial ArcadeAdmin-7K4m-2026!.
2. En Firebase Console abre Authentication > Users, busca esa cuenta y copia su UID.
3. En Realtime Database > Data, crea la clave /admins/UID_COPIADO con el booleano true (sin comillas).
4. Cierra sesión y vuelve a entrar con arcade_admin. Aparecerá el botón ADMIN.
5. Después, comparte el enlace de GitHub Pages con tus amigos.
El panel permite añadir cuentas cloud, cambiar puntos, aplicar sanciones por 1 h, 24 h, 7 días, 30 días o permanentemente con motivo y retirarlas. Las reglas de Firebase autorizan esas operaciones usando el UID del admin, no una contraseña incrustada en JavaScript.
Límites deliberados
Los usuarios se autentican con nombre y contraseña; el sitio genera por debajo un email sintético a partir del ID de Firebase para Authentication, así que no hay restablecimiento por correo. No se guarda una copia de la base de datos de cuentas en localStorage. Firebase Auth mantiene su token de sesión en el navegador para que la sesión funcione; los datos de cuenta, ranking y sanciones viven en RTDB.

El cliente que coordina una partida aún calcula la puntuación del juego. Las reglas impiden editar perfiles ajenos y ponen un límite a cada actualización propia, pero no se despliega una función de servidor que valide cada movimiento de los minijuegos. Las partidas y puntos son recreativos.
