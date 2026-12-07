import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/**
 * Descarga `texto` como fichero. Nada sale a ningún servidor.
 * En la app nativa la webview no descarga ficheros: se escribe en la caché de la app y se abre el menú de compartir
 * para que la persona lo guarde donde quiera (Archivos, Drive, correo…).
 */
export async function descargarFichero(nombre: string, texto: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: nombre, data: texto, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: nombre, files: [uri] })
    return
  }
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function nombreCopia(prefijo: string): string {
  return `gestor-finanzas-${prefijo}-${new Date().toISOString().slice(0, 10)}.json`
}

/** Contenido de un fichero elegido por la persona, como texto. */
export function leerTexto(fichero: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () => resolve(String(lector.result))
    lector.onerror = () => reject(lector.error)
    lector.readAsText(fichero)
  })
}
