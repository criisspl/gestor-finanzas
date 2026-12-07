# Publicar en Google Play y App Store

La app nativa es la misma web empaquetada con Capacitor (`android/`, `ios/`, `capacitor.config.ts`). Identificador en las tiendas: `io.github.criisspl.finanzas` (no se puede cambiar tras la primera subida).

En la app nativa **no hay cuentas ni servidor**: los datos se guardan cifrados solo en el móvil de cada persona. Para cambiar de móvil, «Descargar copia cifrada» en Ajustes e importarla en el nuevo.

## 0. Una vez, antes de nada

**Política de privacidad**: en `public/privacidad.html` cambia `NOMBRE_RESPONSABLE` y `CORREO_DE_CONTACTO`, y publica la web (Vercel). Su URL (`https://tu-dominio/privacidad.html`) es la que piden las tiendas.

## 1. Build

```bash
npm ci
npm run build:movil   # build + cap sync
npm run android       # abre Android Studio
npm run ios           # abre Xcode (solo en Mac)
```

Antes de cada subida, sube la versión: Android en `android/app/build.gradle` (`versionCode` +1 y `versionName`), iOS en Xcode (*Version* y *Build*).

Iconos y pantalla de inicio salen de `assets/`; para regenerarlos: `npx @capacitor/assets generate` (no toques `public/manifest.webmanifest` si te lo cambia).

## 2. Google Play (25 $ una vez)

1. Cuenta en [Play Console](https://play.google.com/console/signup) como **personal**. Te pedirá verificar identidad y un móvil Android.
2. **Firma**: en Android Studio, *Build → Generate Signed App Bundle* → crea un keystore nuevo (`.jks`). Guárdalo junto a su contraseña fuera del repo (en un gestor de contraseñas): sin él no podrás actualizar. Activa *Play App Signing* al subir.
3. Crea la app, sube el `.aab` a **Prueba cerrada** y añade al menos **12 personas** que la tengan instalada **14 días seguidos**. Es obligatorio para cuentas personales nuevas antes de poder pasar a producción.
4. Rellena *Contenido de la app*:
   - Política de privacidad: la URL de arriba.
   - **Seguridad de los datos**: «La app no recoge ni comparte datos de usuario». Es verdad: nada sale del móvil.
   - Acceso a la app: no hace falta cuenta.
   - Anuncios: no. Público objetivo: mayores de 18. Clasificación de contenido: cuestionario (todo «no»).
   - Categoría *Finanzas*: Google pedirá la declaración de apps financieras; marca que **no** ofrece préstamos ni servicios financieros, solo gestión de presupuesto personal.
5. Ficha: nombre, descripción corta (80) y larga, icono 512×512 (`assets/icon-only.png` reducido), gráfico destacado 1024×500 y al menos 2 capturas del móvil.
6. Tras los 14 días: *Solicitar acceso a producción* → revisión (de horas a una semana).

## 3. App Store (99 $/año, necesitas un Mac con Xcode)

1. Apúntate al [Apple Developer Program](https://developer.apple.com/programs/enroll/) como persona física (con tu Apple ID y doble factor).
2. En Xcode, *App → Signing & Capabilities*: elige tu *Team* y deja *Automatically manage signing*. Xcode crea el certificado y el perfil.
3. En [App Store Connect](https://appstoreconnect.apple.com) crea la app con el bundle ID `io.github.criisspl.finanzas`.
4. En Xcode: destino *Any iOS Device* → *Product → Archive* → *Distribute App → App Store Connect*. Pruébala primero en **TestFlight**.
5. Rellena:
   - URL de política de privacidad y **etiqueta de privacidad**: «Datos no recopilados». El proyecto ya lleva `PrivacyInfo.xcprivacy` (sin rastreo; UserDefaults con motivo CA92.1).
   - **Cumplimiento de exportación**: la app usa cifrado (AES-GCM de Web Crypto, del sistema) para proteger los datos de la persona. Responde el cuestionario según [la guía de Apple](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance); con algoritmos estándar normalmente basta la declaración, sin documentación extra.
   - **Notas para la revisión**: «No hay cuentas: todo se guarda cifrado en el dispositivo. Para probarla rápido, en la primera pantalla elige “Datos de ejemplo”.»
   - Capturas de iPhone 6,9" (y iPad si no la limitas a iPhone), descripción, palabras clave, categoría *Finanzas*, edad 4+.
6. *Enviar para revisión* (suele tardar 1–3 días).

## Ojo

- La contraseña no se puede recuperar y los datos no están en ningún servidor: dilo en la descripción («si desinstalas la app sin descargar una copia, pierdes los datos») para evitar reseñas de «perdí mis datos».
- Apple a veces rechaza apps que son «una web metida en una app» (guideline 4.2). Que funcione sin conexión y guarde en el dispositivo ayuda.
