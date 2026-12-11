import { useState, type FormEvent } from 'react'
import type { EntradaCierre } from '../domain/cierre.ts'
import { parsearImporte, parsearImporteConSigno } from '../domain/formato.ts'
import type { Cuenta, DatosMes } from '../domain/tipos.ts'

interface Props {
  nombreMes: string
  datos: DatosMes
  cuentas: Cuenta[]
  /** Nómina que se espera si no se apunta otra. */
  nominaPrevista: number
  /** Devuelve lo que se ha hecho (para enseñarlo) o null si no se pudo guardar. */
  onGuardar: (e: EntradaCierre) => Promise<string[] | null>
  onCerrar: () => void
}

const texto = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/**
 * «Ha llegado la nómina»: nómina real, sobrante del mes anterior, saldos, y si hace falta un gasto fijo o una deuda
 * nuevos. Lo que se deja vacío no se toca.
 */
export function CierreMes({ nombreMes, datos, cuentas, nominaPrevista, onGuardar, onCerrar }: Props) {
  const [nomina, setNomina] = useState('')
  const [sobrante, setSobrante] = useState(texto(datos.arrastreReal))
  const [saldos, setSaldos] = useState<Record<string, string>>({})
  const [fijoNombre, setFijoNombre] = useState('')
  const [fijoImporte, setFijoImporte] = useState('')
  const [deudaNombre, setDeudaNombre] = useState('')
  const [deudaImporte, setDeudaImporte] = useState('')
  const [deudaDetalle, setDeudaDetalle] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const leer = (t: string, conSigno = false) =>
      t.trim() ? (conSigno ? parsearImporteConSigno(t) : parsearImporte(t)) : undefined
    const n = leer(nomina)
    const s = leer(sobrante, true)
    const fi = leer(fijoImporte)
    const di = leer(deudaImporte)
    const porCuenta = cuentas.map((c) => [c.id, leer(saldos[c.id] ?? '', true)] as const)
    if (n === null || s === null || fi === null || di === null || porCuenta.some(([, v]) => v === null))
      return setAviso('Revisa los importes: tienen que ser números, por ejemplo 1250, 12,50 o -283.')
    if (n !== undefined && n <= 0) return setAviso('La nómina tiene que ser mayor que 0.')
    const fn = fijoNombre.trim()
    if (Boolean(fn) !== (fi !== undefined) || fi === 0)
      return setAviso('Para un gasto fijo pon el nombre y un importe mayor que 0.')
    const dn = deudaNombre.trim()
    if (Boolean(dn) !== (di !== undefined) || di === 0)
      return setAviso('Para anotar una deuda pon el nombre y un importe mayor que 0.')
    const entrada: EntradaCierre = {
      nomina: n,
      sobrante: s,
      saldos: Object.fromEntries(porCuenta.filter((p): p is readonly [string, number] => typeof p[1] === 'number')),
      ...(fn && fi ? { fijoNuevo: { nombre: fn, importe: fi } } : {}),
      ...(dn && di ? { deudaNueva: { nombre: dn, importe: di, detalle: deudaDetalle.trim() || null } } : {}),
    }
    if (n === undefined && s === undefined && !Object.keys(entrada.saldos).length && !fn && !dn)
      return setAviso('Rellena al menos un campo.')
    setAviso(null)
    const hecho = await onGuardar(entrada)
    if (hecho) {
      setNomina('')
      setSaldos({})
      setFijoNombre('')
      setFijoImporte('')
      setDeudaNombre('')
      setDeudaImporte('')
      setDeudaDetalle('')
      onCerrar()
    }
  }

  return (
    <section aria-labelledby="t-cierre">
      <div className="head">
        <h2 id="t-cierre">Ha llegado la nómina de {nombreMes}</h2>
      </div>
      <p className="sub ajustado">Rellena lo que tengas y guarda; lo que dejes vacío no se toca.</p>
      <form className="form" onSubmit={enviar}>
        <div className="fila2">
          <label>
            Nómina recibida (€)
            <input
              id="c-nomina"
              inputMode="decimal"
              value={nomina}
              onChange={(e) => setNomina(e.target.value)}
              placeholder={texto(datos.nomina ?? nominaPrevista)}
            />
          </label>
          <label>
            Sobrante del mes anterior (€)
            <input
              id="c-sobrante"
              inputMode="text"
              value={sobrante}
              onChange={(e) => setSobrante(e.target.value)}
              placeholder="Se calcula solo; -89,13 si faltó"
            />
          </label>
        </div>
        {cuentas.map((c) => (
          <label key={c.id}>
            Saldo de {c.nombre} (€, negativo si está en descubierto)
            <input
              id={`c-saldo-${c.id}`}
              inputMode="text"
              value={saldos[c.id] ?? ''}
              placeholder={texto(datos.saldos[c.id])}
              onChange={(e) => setSaldos((prev) => ({ ...prev, [c.id]: e.target.value }))}
            />
          </label>
        ))}
        {!cuentas.length && <p className="donde">Añade tus cuentas en «Ajustes» para apuntar sus saldos.</p>}
        <div className="fila2">
          <label>
            Gasto fijo nuevo
            <input
              id="c-fijo"
              value={fijoNombre}
              onChange={(e) => setFijoNombre(e.target.value)}
              placeholder="Gimnasio, Spotify…"
            />
          </label>
          <label>
            Al mes (€)
            <input
              id="c-fijo-importe"
              inputMode="decimal"
              value={fijoImporte}
              onChange={(e) => setFijoImporte(e.target.value)}
            />
          </label>
        </div>
        <div className="fila2">
          <label>
            Deuda nueva
            <input
              id="c-deuda"
              value={deudaNombre}
              onChange={(e) => setDeudaNombre(e.target.value)}
              placeholder="Préstamo, plazos…"
            />
          </label>
          <label>
            A devolver (€)
            <input
              id="c-deuda-importe"
              inputMode="decimal"
              value={deudaImporte}
              onChange={(e) => setDeudaImporte(e.target.value)}
            />
          </label>
        </div>
        <label>
          Detalle de la deuda (opcional)
          <input
            id="c-deuda-detalle"
            value={deudaDetalle}
            onChange={(e) => setDeudaDetalle(e.target.value)}
            placeholder="Para cuándo, a quién…"
          />
        </label>
        {aviso && (
          <p className="aviso" role="alert">
            {aviso}
          </p>
        )}
        <div className="acciones">
          <div className="grupo">
            <button className="btn primario" type="submit">
              Guardar
            </button>
            <button className="btn suave" type="button" onClick={onCerrar}>
              Cancelar
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}
