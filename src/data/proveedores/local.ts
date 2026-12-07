import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import type { AlmacenBoveda } from '../boveda.ts'
import type { Sobre } from '../cifrado.ts'
import type { ProveedorAlmacen } from './tipos.ts'

const CLAVE = 'gestor-finanzas:boveda-local'

/** Dónde se guarda el texto del sobre: el `localStorage` del navegador o el almacenamiento propio de la app nativa. */
export interface AlmacenTexto {
  leer(clave: string): Promise<string | null>
  escribir(clave: string, valor: string): Promise<void>
  borrar(clave: string): Promise<void>
}

export const textoNavegador: AlmacenTexto = {
  async leer(clave) {
    return localStorage.getItem(clave)
  },
  async escribir(clave, valor) {
    localStorage.setItem(clave, valor)
  },
  async borrar(clave) {
    localStorage.removeItem(clave)
  },
}

/**
 * App nativa: el sistema puede vaciar el `localStorage` de la webview para liberar espacio,
 * así que el sobre va a Preferences (SharedPreferences en Android, UserDefaults en iOS), que no se borra solo.
 */
export const textoDispositivo: AlmacenTexto = {
  async leer(key) {
    return (await Preferences.get({ key })).value
  },
  async escribir(key, value) {
    await Preferences.set({ key, value })
  },
  async borrar(key) {
    await Preferences.remove({ key })
  },
}

/** Guarda el sobre cifrado en el dispositivo. Los datos de ejemplo sin cifrar son otro proveedor (`demo.ts`). */
export function almacenLocal(texto: AlmacenTexto): AlmacenBoveda {
  return {
    async leer() {
      const guardado = await texto.leer(CLAVE)
      return guardado ? (JSON.parse(guardado) as Sobre) : null
    },
    async escribir(sobre) {
      await texto.escribir(CLAVE, JSON.stringify(sobre))
    },
    // Nunca hubo datos en claro en este almacén
    async leerSinCifrar() {
      return null
    },
    async borrarSinCifrar() {},
    async borrar() {
      await texto.borrar(CLAVE)
    },
  }
}

const nativo = Capacitor.isNativePlatform()

export const proveedorLocal: ProveedorAlmacen = {
  id: 'local',
  nombre: nativo ? 'Solo en este móvil (cifrado)' : 'Solo en este navegador (cifrado)',
  descripcion: nativo
    ? 'Tus datos cifrados se quedan en este móvil, sin cuenta ni servidor. Si desinstalas la app sin descargar antes una copia cifrada, los pierdes.'
    : 'Tus datos cifrados se quedan en este navegador, sin cuenta ni servidor. Si borras los datos del navegador, los pierdes.',
  campos: [],
  crearAlmacen: () => almacenLocal(nativo ? textoDispositivo : textoNavegador),
}
