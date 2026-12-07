import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Empaquetado nativo (Google Play y App Store) con Capacitor: la app web de `dist/` dentro de una webview.
 * `appId` es el identificador en las tiendas: no se puede cambiar después de la primera subida.
 */
const config = {
  appId: 'io.github.criisspl.finanzas',
  appName: 'Gestor de finanzas',
  webDir: 'dist',
  android: {
    // Nada de http en claro ni contenido mixto: todo va por https
    allowMixedContent: false,
  },
  ios: {
    // Respeta las zonas seguras (notch) con el viewport-fit=cover del index.html
    contentInset: 'never',
  },
} satisfies CapacitorConfig

export default config
