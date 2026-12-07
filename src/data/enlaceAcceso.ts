import type { SupabaseClient } from '@supabase/supabase-js'

/** Esquema propio de la app nativa: el enlace mágico vuelve a `io.github.criisspl.finanzas://acceso`. */
export const ESQUEMA_APP = 'io.github.criisspl.finanzas'
export const URL_RETORNO_APP = `${ESQUEMA_APP}://acceso`

/** Dónde manda Supabase a la persona tras pulsar el enlace: la app nativa o esta misma web. */
export function urlRetorno(nativo: boolean, origenWeb: string): string {
  return nativo ? URL_RETORNO_APP : origenWeb
}

export type DatosEnlace =
  | { tipo: 'codigo'; codigo: string }
  | { tipo: 'tokens'; accessToken: string; refreshToken: string }
  | { tipo: 'error'; mensaje: string }

/**
 * Lee lo que trae el enlace que ha abierto la app. Supabase manda los tokens en el fragmento (flujo implícito)
 * o un `code` (flujo PKCE); si el enlace ha caducado, un `error_description`. Cualquier otra dirección se ignora.
 */
export function leerEnlace(url: string): DatosEnlace | null {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (u.protocol !== `${ESQUEMA_APP}:` || u.host !== 'acceso') return null
  const parametros = new URLSearchParams(u.hash.slice(1))
  u.searchParams.forEach((v, k) => { if (!parametros.has(k)) parametros.set(k, v) })

  const error = parametros.get('error_description') ?? parametros.get('error')
  if (error) return { tipo: 'error', mensaje: error }
  const codigo = parametros.get('code')
  if (codigo) return { tipo: 'codigo', codigo }
  const accessToken = parametros.get('access_token')
  const refreshToken = parametros.get('refresh_token')
  if (accessToken && refreshToken) return { tipo: 'tokens', accessToken, refreshToken }
  return null
}

type AuthAcceso = Pick<SupabaseClient['auth'], 'exchangeCodeForSession' | 'setSession'>

/**
 * Abre la sesión con el enlace. Devuelve null si ha ido bien o el enlace no era de acceso, o un texto de error para mostrar.
 * La sesión nueva llega a la app por `onAuthStateChange`.
 */
export async function completarAcceso(auth: AuthAcceso, url: string): Promise<string | null> {
  const datos = leerEnlace(url)
  if (!datos) return null
  if (datos.tipo === 'error') return 'El enlace no vale o ha caducado. Pide otro desde la app.'
  const { error } =
    datos.tipo === 'codigo'
      ? await auth.exchangeCodeForSession(datos.codigo)
      : await auth.setSession({ access_token: datos.accessToken, refresh_token: datos.refreshToken })
  return error ? 'No se pudo entrar con ese enlace. Pide otro desde la app.' : null
}
