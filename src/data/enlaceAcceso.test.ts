import { describe, expect, it, vi } from 'vitest'
import { completarAcceso, leerEnlace, urlRetorno, URL_RETORNO_APP } from './enlaceAcceso.ts'

describe('urlRetorno', () => {
  it('en la app nativa vuelve al esquema propio y en la web al origen', () => {
    expect(urlRetorno(true, 'https://finanzas.example')).toBe('io.github.criisspl.finanzas://acceso')
    expect(urlRetorno(false, 'https://finanzas.example')).toBe('https://finanzas.example')
  })
})

describe('leerEnlace', () => {
  it('lee los tokens del fragmento (flujo implícito)', () => {
    expect(leerEnlace(`${URL_RETORNO_APP}#access_token=a&refresh_token=r&type=magiclink`)).toEqual({
      tipo: 'tokens',
      accessToken: 'a',
      refreshToken: 'r',
    })
  })

  it('lee el código de la consulta (flujo PKCE)', () => {
    expect(leerEnlace(`${URL_RETORNO_APP}?code=abc`)).toEqual({ tipo: 'codigo', codigo: 'abc' })
  })

  it('devuelve el error si el enlace ha caducado', () => {
    expect(leerEnlace(`${URL_RETORNO_APP}#error=access_denied&error_description=Email+link+is+invalid+or+has+expired`)).toEqual({
      tipo: 'error',
      mensaje: 'Email link is invalid or has expired',
    })
  })

  it('ignora enlaces de otro esquema, otra ruta o sin datos', () => {
    expect(leerEnlace('https://evil.example/acceso#access_token=a&refresh_token=r')).toBeNull()
    expect(leerEnlace('io.github.criisspl.finanzas://otra#access_token=a&refresh_token=r')).toBeNull()
    expect(leerEnlace(URL_RETORNO_APP)).toBeNull()
    expect(leerEnlace('no es una url')).toBeNull()
  })
})

describe('completarAcceso', () => {
  const auth = () => ({
    exchangeCodeForSession: vi.fn(async () => ({ data: {}, error: null })),
    setSession: vi.fn(async () => ({ data: {}, error: null })),
  })

  it('abre la sesión con los tokens', async () => {
    const a = auth()
    await expect(completarAcceso(a as never, `${URL_RETORNO_APP}#access_token=a&refresh_token=r`)).resolves.toBeNull()
    expect(a.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' })
  })

  it('canjea el código', async () => {
    const a = auth()
    await expect(completarAcceso(a as never, `${URL_RETORNO_APP}?code=abc`)).resolves.toBeNull()
    expect(a.exchangeCodeForSession).toHaveBeenCalledWith('abc')
  })

  it('avisa si Supabase rechaza el enlace', async () => {
    const a = auth()
    a.setSession.mockResolvedValueOnce({ data: {}, error: { message: 'x' } } as never)
    await expect(completarAcceso(a as never, `${URL_RETORNO_APP}#access_token=a&refresh_token=r`)).resolves.toMatch(/No se pudo entrar/)
  })

  it('no toca la sesión con un enlace ajeno', async () => {
    const a = auth()
    await expect(completarAcceso(a as never, 'https://otra.example')).resolves.toBeNull()
    expect(a.setSession).not.toHaveBeenCalled()
  })
})
