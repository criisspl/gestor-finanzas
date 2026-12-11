import { inicioDe } from './ciclo.ts'
import { euros } from './formato.ts'
import { consumo, gastadoEn, pendientesPago } from './partidas.ts'
import { redondear } from './reglas.ts'
import {
  DATOS_MES_VACIO,
  type Cobro,
  type Cuenta,
  type DatosMes,
  type Deuda,
  type GastoFijo,
  type GastoVariable,
  type Meses,
  type NuevaDeuda,
  type NuevaPartida,
  type Partida,
  type Recibos,
} from './tipos.ts'

/** Todo lo que hace falta para calcular el arrastre entre meses. */
export interface DatosCiclo {
  diaInicio: number
  partidas: Partida[]
  gastos: GastoVariable[]
  meses: Meses
  /** Suma de los ingresos mensuales: la nómina de un mes en el que no se ha apuntado la real. */
  ingresoBase: number
  /** Fecha de hoy (YYYY-MM-DD). */
  hoy: string
}

export const datosMes = (meses: Meses, mes: string): DatosMes => meses[mes] ?? DATOS_MES_VACIO

/** Meses de nómina que existen (con datos o con partidas), del más antiguo al más reciente. */
export const listaMeses = (partidas: Partida[], meses: Meses): string[] =>
  [...new Set([...Object.keys(meses), ...partidas.map((p) => p.mes)])].sort()

export const ingresoDe = (mes: string, d: DatosCiclo): number => datosMes(d.meses, mes).nomina ?? d.ingresoBase

/** Lo que pasa del mes anterior a este: el valor apuntado a mano, o el sobrante calculado una vez empezado el mes. */
export function arrastre(mes: string, d: DatosCiclo): number {
  const real = datosMes(d.meses, mes).arrastreReal
  if (real !== null) return real
  const lista = listaMeses(d.partidas, d.meses)
  const k = lista.indexOf(mes)
  return k > 0 && d.hoy >= inicioDe(mes, d.diaInicio) ? sobranteDe(lista[k - 1], d) : 0
}

/** Nómina más arrastre menos lo que consumen las partidas del mes. Negativo si falta. */
export function sobranteDe(mes: string, d: DatosCiclo): number {
  const consumido = d.partidas
    .filter((p) => p.mes === mes)
    .reduce((a, p) => a + consumo(p, gastadoEn(p, d.gastos, d.diaInicio)), 0)
  return redondear(ingresoDe(mes, d) + arrastre(mes, d) - consumido)
}

/** Copia las partidas de un mes a otro (con id nuevo). No hace nada si el mes de destino ya tiene partidas. */
export function copiarPartidas(partidas: Partida[], desde: string, hasta: string, nuevoId: () => string): Partida[] {
  if (partidas.some((p) => p.mes === hasta)) return []
  return partidas.filter((p) => p.mes === desde).map((p) => ({ ...p, id: nuevoId(), mes: hasta }))
}

/** Suma `delta` al saldo de una cuenta en un mes. Si ese saldo no se ha apuntado, no se inventa: queda igual. */
export function ajustarSaldo(meses: Meses, mes: string, cuenta: string, delta: number): Meses {
  const actual = datosMes(meses, mes)
  const saldo = actual.saldos[cuenta]
  if (saldo === undefined) return meses
  return { ...meses, [mes]: { ...actual, saldos: { ...actual.saldos, [cuenta]: redondear(saldo + delta) } } }
}

/** Lo que se rellena en «Ha llegado la nómina». Lo que falta (undefined) no se toca. */
export interface Cierre {
  nomina?: number
  sobrante?: number
  saldos: Record<string, number>
}

export function aplicarCierre(actual: DatosMes, c: Cierre): DatosMes {
  return {
    ...actual,
    ...(c.nomina !== undefined ? { nomina: c.nomina, nominaRecibida: true } : {}),
    ...(c.sobrante !== undefined ? { arrastreReal: c.sobrante } : {}),
    saldos: { ...actual.saldos, ...c.saldos },
  }
}

/** Cuenta de la partida: la suya si existe, y si no la de nómina (la primera). */
export function cuentaDePartida(p: Pick<Partida, 'cuenta'>, cuentas: Cuenta[]): Cuenta | null {
  return cuentas.find((c) => c.id === p.cuenta) ?? cuentas[0] ?? null
}

export interface Traspaso {
  cuenta: Cuenta
  partidas: Partida[]
  total: number
}

export interface PlanTraspasos {
  /** Nómina más arrastre: lo que entra en la cuenta de nómina. */
  disponible: number
  /** Lo que hay que transferir a cada una de las demás cuentas. */
  transferir: Traspaso[]
  /** Lo que se queda en la cuenta de nómina. */
  seQueda: Traspaso
  /** Disponible menos todas las partidas (negativo si las partidas superan la nómina). */
  sinAsignar: number
}

/** Cómo repartir lo cobrado entre las cuentas. null si todavía no hay cuentas. */
export function planTraspasos(
  cuentas: Cuenta[],
  partidas: Partida[],
  nomina: number,
  arrastreMes: number,
): PlanTraspasos | null {
  const [principal, ...otras] = cuentas
  if (!principal) return null
  const total = (ps: Partida[]) => redondear(ps.reduce((a, p) => a + p.importe, 0))
  const de = (c: Cuenta) => partidas.filter((p) => cuentaDePartida(p, cuentas)?.id === c.id)
  const disponible = redondear(nomina + arrastreMes)
  const transferir = otras.map((cuenta) => ({ cuenta, partidas: de(cuenta), total: total(de(cuenta)) }))
  const aOtras = redondear(transferir.reduce((a, t) => a + t.total, 0))
  return {
    disponible,
    transferir,
    seQueda: { cuenta: principal, partidas: de(principal), total: redondear(disponible - aOtras) },
    sinAsignar: redondear(disponible - total(partidas)),
  }
}

/** Lo que se rellena en «Ha llegado la nómina», además de nómina, sobrante y saldos. */
export interface EntradaCierre extends Cierre {
  /** Gasto fijo nuevo que empieza este mes (cuenta como esencial). */
  fijoNuevo?: { nombre: string; importe: number }
  deudaNueva?: { nombre: string; importe: number; detalle: string | null }
}

/** Contexto que hace falta para preparar el cierre de un mes. */
export interface ContextoCierre {
  ciclo: DatosCiclo
  fijos: GastoFijo[]
  recibos: Recibos
  cobros: Cobro[]
  cuentas: Cuenta[]
  deudas: Deuda[]
}

/** Todos los cambios que provoca guardar «Ha llegado la nómina». */
export interface PlanCierre {
  datos: DatosMes
  partidasNuevas: NuevaPartida[]
  partidasCambiadas: Partida[]
  /** Cobros pendientes del mes anterior, ya con el mes nuevo. */
  cobrosMovidos: Cobro[]
  fijoNuevo: Omit<GastoFijo, 'id'> | null
  deudasNuevas: NuevaDeuda[]
  deudasCambiadas: Deuda[]
  /** Qué se ha hecho, para enseñárselo a la persona. */
  resumen: string[]
}

const nombreDescubierto = (c: Cuenta) => `Descubierto ${c.nombre}`
const nombreSaldar = (c: Cuenta) => `Saldar descubierto ${c.nombre}`
const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Prepara el cierre de un mes sin tocar nada. La primera vez que se apunta la nómina, el mes hereda del anterior
 * los recibos sin pagar (como partidas) y los cobros pendientes; si no se apunta el sobrante, se calcula sumando
 * esos recibos (se supone que estaban presupuestados en una partida del mes anterior). Una cuenta en negativo crea
 * (o actualiza) la partida para saldarla y la deuda correspondiente.
 */
export function prepararCierre(mes: string, entrada: EntradaCierre, ctx: ContextoCierre): PlanCierre {
  const actual = datosMes(ctx.ciclo.meses, mes)
  const resumen: string[] = []
  const partidasMes = ctx.ciclo.partidas.filter((p) => p.mes === mes)
  let orden = partidasMes.reduce((m, p) => Math.max(m, p.orden), 0)
  const partidasNuevas: NuevaPartida[] = []
  const partidasCambiadas: Partida[] = []
  let cobrosMovidos: Cobro[] = []
  let sobrante = entrada.sobrante

  const lista = listaMeses(ctx.ciclo.partidas, ctx.ciclo.meses)
  const anterior = lista.filter((m) => m < mes).pop()
  if (entrada.nomina !== undefined && !actual.nominaRecibida && anterior) {
    const { pendientes, total } = pendientesPago(ctx.fijos, ctx.recibos, anterior)
    for (const f of pendientes) {
      partidasNuevas.push({
        mes,
        nombre: `Pendiente: ${f.nombre}`,
        detalle: 'Recibo sin pagar del mes anterior',
        importe: f.importe,
        variable: false,
        orden: ++orden,
        cuenta: ctx.cuentas[0]?.id ?? null,
      })
    }
    cobrosMovidos = ctx.cobros.filter((c) => c.mes === anterior && !c.cobrado).map((c) => ({ ...c, mes }))
    if (sobrante === undefined && actual.arrastreReal === null)
      sobrante = redondear(sobranteDe(anterior, ctx.ciclo) + total)
    if (pendientes.length) resumen.push(`${pendientes.length} recibo(s) sin pagar pasados a este mes`)
    if (cobrosMovidos.length) resumen.push(`${cobrosMovidos.length} cobro(s) pendientes pasados a este mes`)
  }

  const deudasNuevas: NuevaDeuda[] = []
  const deudasCambiadas: Deuda[] = []
  for (const [id, saldo] of Object.entries(entrada.saldos)) {
    const cuenta = ctx.cuentas.find((c) => c.id === id)
    if (!cuenta || saldo >= 0) continue
    const falta = redondear(-saldo)
    const partida = partidasMes.find((p) => igual(p.nombre, nombreSaldar(cuenta)))
    if (!partida)
      partidasNuevas.push({
        mes,
        nombre: nombreSaldar(cuenta),
        detalle: null,
        importe: falta,
        variable: false,
        orden: ++orden,
        cuenta: id,
      })
    else if (partida.importe !== falta) partidasCambiadas.push({ ...partida, importe: falta })
    const deuda = ctx.deudas.find((d) => igual(d.nombre, nombreDescubierto(cuenta)))
    if (!deuda)
      deudasNuevas.push({
        nombre: nombreDescubierto(cuenta),
        detalle: 'Se salda con la nómina',
        importe: falta,
        estado: null,
        estadoTexto: null,
      })
    else if (deuda.importe !== falta) deudasCambiadas.push({ ...deuda, importe: falta })
    resumen.push(`Descubierto en ${cuenta.nombre}: ${euros(falta)} a saldar`)
  }

  const fijoNuevo = entrada.fijoNuevo
    ? {
        tipo: 'fijo' as const,
        nombre: entrada.fijoNuevo.nombre,
        importe: entrada.fijoNuevo.importe,
        categoria: 'esencial' as const,
      }
    : null
  if (fijoNuevo) resumen.push('Gasto fijo anotado')
  if (entrada.deudaNueva) {
    deudasNuevas.push({ ...entrada.deudaNueva, estado: null, estadoTexto: null })
    resumen.push('Deuda anotada')
  }
  if (entrada.nomina !== undefined) resumen.unshift('Nómina anotada')

  return {
    datos: aplicarCierre(actual, { nomina: entrada.nomina, sobrante, saldos: entrada.saldos }),
    partidasNuevas,
    partidasCambiadas,
    cobrosMovidos,
    fijoNuevo,
    deudasNuevas,
    deudasCambiadas,
    resumen,
  }
}
