import { describe, expect, it } from 'vitest'
import {
  aplicarCierre,
  arrastre,
  ajustarSaldo,
  copiarPartidas,
  planTraspasos,
  prepararCierre,
  sobranteDe,
  type ContextoCierre,
  type DatosCiclo,
} from './cierre.ts'
import {
  DATOS_MES_VACIO,
  type Cobro,
  type Cuenta,
  type Deuda,
  type GastoFijo,
  type GastoVariable,
  type Partida,
} from './tipos.ts'

const partida = (p: Partial<Partida> & Pick<Partida, 'id' | 'mes'>): Partida => ({
  nombre: p.id,
  detalle: null,
  importe: 100,
  variable: false,
  orden: 1,
  ...p,
})
const gasto = (importe: number, partida: string, fecha: string): GastoVariable => ({
  id: `g${fecha}${importe}`,
  tipo: 'gasto',
  nombre: 'x',
  importe,
  categoria: 'esencial',
  fecha,
  partida,
})
const cuentas: Cuenta[] = [
  { id: 'n', nombre: 'Cuenta nómina' },
  { id: 'g', nombre: 'Cuenta gastos' },
]

const base = (extra: Partial<DatosCiclo> = {}): DatosCiclo => ({
  diaInicio: 27,
  partidas: [partida({ id: 'a', mes: '2026-10', importe: 100 }), partida({ id: 'b', mes: '2026-11', importe: 100 })],
  gastos: [],
  meses: {},
  ingresoBase: 1000,
  hoy: '2026-11-01',
  ...extra,
})

describe('arrastre y sobrante', () => {
  it('el sobrante es nómina más arrastre menos lo consumido', () => {
    expect(sobranteDe('2026-10', base())).toBe(900)
  })

  it('el mes siguiente arrastra el sobrante una vez empezado', () => {
    expect(arrastre('2026-11', base())).toBe(900)
    expect(arrastre('2026-11', base({ hoy: '2026-10-20' }))).toBe(0)
  })

  it('el arrastre real apuntado manda sobre el calculado', () => {
    const d = base({ meses: { '2026-11': { ...DATOS_MES_VACIO, arrastreReal: 50 } } })
    expect(arrastre('2026-11', d)).toBe(50)
    expect(sobranteDe('2026-11', d)).toBe(950)
  })

  it('usa la nómina real del mes si se apuntó', () => {
    const d = base({ meses: { '2026-10': { ...DATOS_MES_VACIO, nomina: 1200 } } })
    expect(sobranteDe('2026-10', d)).toBe(1100)
  })

  it('una partida variable cuenta lo gastado dentro de su ciclo', () => {
    const d = base({
      partidas: [partida({ id: 'v', mes: '2026-11', variable: true })],
      gastos: [gasto(30, 'v', '2026-10-28'), gasto(20, 'v', '2026-11-26'), gasto(10, 'v', '2026-11-27')],
    })
    expect(sobranteDe('2026-11', d)).toBe(950)
  })
})

describe('copiarPartidas', () => {
  it('copia con id nuevo y no pisa un mes que ya tiene partidas', () => {
    let n = 0
    const ps = [partida({ id: 'a', mes: '2026-10' })]
    const copia = copiarPartidas(ps, '2026-10', '2026-11', () => `nuevo${++n}`)
    expect(copia).toEqual([{ ...ps[0], id: 'nuevo1', mes: '2026-11' }])
    expect(copiarPartidas([...ps, ...copia], '2026-10', '2026-11', () => 'otro')).toEqual([])
  })
})

describe('ajustarSaldo', () => {
  it('suma al saldo ya apuntado y redondea', () => {
    const meses = { '2026-11': { ...DATOS_MES_VACIO, saldos: { n: 10.1 } } }
    expect(ajustarSaldo(meses, '2026-11', 'n', 0.2)['2026-11'].saldos.n).toBe(10.3)
  })

  it('si no hay saldo apuntado no inventa uno', () => {
    expect(ajustarSaldo({}, '2026-11', 'n', 5)).toEqual({})
  })
})

describe('aplicarCierre', () => {
  it('rellena solo lo que se indica', () => {
    const actual = { ...DATOS_MES_VACIO, saldos: { n: 1, g: 2 } }
    expect(aplicarCierre(actual, { saldos: { g: 9 } })).toEqual({ ...actual, saldos: { n: 1, g: 9 } })
    expect(aplicarCierre(actual, { nomina: 1500, sobrante: 40, saldos: {} })).toEqual({
      nomina: 1500,
      nominaRecibida: true,
      arrastreReal: 40,
      saldos: { n: 1, g: 2 },
    })
  })
})

describe('planTraspasos', () => {
  const ps = [
    partida({ id: 'a', mes: '2026-11', importe: 300, cuenta: 'g' }),
    partida({ id: 'b', mes: '2026-11', importe: 200, cuenta: 'n' }),
    partida({ id: 'c', mes: '2026-11', importe: 50, cuenta: 'borrada' }),
  ]

  it('transfiere a cada cuenta y el resto se queda en la de nómina', () => {
    const plan = planTraspasos(cuentas, ps, 1000, 100)
    expect(plan?.disponible).toBe(1100)
    expect(plan?.transferir).toHaveLength(1)
    expect(plan?.transferir[0].total).toBe(300)
    expect(plan?.seQueda.total).toBe(800)
    expect(plan?.seQueda.partidas.map((p) => p.id)).toEqual(['b', 'c'])
    expect(plan?.sinAsignar).toBe(550)
  })

  it('avisa con sinAsignar negativo si las partidas superan la nómina', () => {
    expect(planTraspasos(cuentas, ps, 400, 0)?.sinAsignar).toBe(-150)
  })

  it('sin cuentas no hay plan', () => {
    expect(planTraspasos([], ps, 1000, 0)).toBeNull()
  })
})

describe('prepararCierre', () => {
  const fijo = (id: string, importe: number): GastoFijo => ({
    id,
    tipo: 'fijo',
    nombre: id,
    importe,
    categoria: 'esencial',
  })
  const cobro = (id: string, mes: string, cobrado = false): Cobro => ({
    id,
    mes,
    nombre: id,
    detalle: null,
    importe: 30,
    cobrado,
    fechaCobro: null,
  })
  const ctx = (extra: Partial<ContextoCierre> = {}): ContextoCierre => ({
    ciclo: base(),
    fijos: [fijo('luz', 40), fijo('agua', 20)],
    recibos: { '2026-10': ['agua'] },
    cobros: [],
    cuentas,
    deudas: [],
    ...extra,
  })

  it('al apuntar la nómina hereda los recibos sin pagar y los cobros pendientes del mes anterior', () => {
    const c = ctx({ cobros: [cobro('bizum', '2026-10'), cobro('ya', '2026-10', true)] })
    const plan = prepararCierre('2026-11', { nomina: 1100, saldos: {} }, c)
    expect(plan.partidasNuevas).toEqual([
      {
        mes: '2026-11',
        nombre: 'Pendiente: luz',
        detalle: 'Recibo sin pagar del mes anterior',
        importe: 40,
        variable: false,
        orden: 2,
        cuenta: 'n',
      },
    ])
    expect(plan.cobrosMovidos).toEqual([{ ...cobro('bizum', '2026-11') }])
    // Sobrante de octubre (900) más el recibo que pasa a noviembre
    expect(plan.datos).toMatchObject({ nomina: 1100, nominaRecibida: true, arrastreReal: 940 })
  })

  it('no vuelve a heredar si la nómina ya estaba apuntada, y respeta el sobrante apuntado', () => {
    const yaCobrada = ctx({
      ciclo: base({ meses: { '2026-11': { ...DATOS_MES_VACIO, nominaRecibida: true, nomina: 1000 } } }),
    })
    expect(prepararCierre('2026-11', { nomina: 1050, saldos: {} }, yaCobrada).partidasNuevas).toEqual([])
    expect(prepararCierre('2026-11', { nomina: 1100, sobrante: -50, saldos: {} }, ctx()).datos.arrastreReal).toBe(-50)
  })

  it('una cuenta en descubierto crea la partida para saldarlo y la deuda', () => {
    const plan = prepararCierre('2026-11', { saldos: { g: -283 } }, ctx())
    expect(plan.partidasNuevas).toEqual([
      {
        mes: '2026-11',
        nombre: 'Saldar descubierto Cuenta gastos',
        detalle: null,
        importe: 283,
        variable: false,
        orden: 2,
        cuenta: 'g',
      },
    ])
    expect(plan.deudasNuevas).toEqual([
      {
        nombre: 'Descubierto Cuenta gastos',
        detalle: 'Se salda con la nómina',
        importe: 283,
        estado: null,
        estadoTexto: null,
      },
    ])
  })

  it('si ya existen, actualiza la partida y la deuda del descubierto', () => {
    const saldar = partida({ id: 's', mes: '2026-11', nombre: 'Saldar descubierto Cuenta gastos', importe: 100 })
    const deuda: Deuda = {
      id: 'd',
      nombre: 'Descubierto Cuenta gastos',
      detalle: null,
      importe: 100,
      estado: null,
      estadoTexto: null,
    }
    const plan = prepararCierre(
      '2026-11',
      { saldos: { g: -150 } },
      ctx({ ciclo: base({ partidas: [saldar] }), deudas: [deuda] }),
    )
    expect(plan.partidasNuevas).toEqual([])
    expect(plan.partidasCambiadas).toEqual([{ ...saldar, importe: 150 }])
    expect(plan.deudasCambiadas).toEqual([{ ...deuda, importe: 150 }])
  })

  it('anota el gasto fijo y la deuda nuevos', () => {
    const plan = prepararCierre(
      '2026-11',
      {
        saldos: {},
        fijoNuevo: { nombre: 'Gimnasio', importe: 30 },
        deudaNueva: { nombre: 'Préstamo', importe: 500, detalle: null },
      },
      ctx(),
    )
    expect(plan.fijoNuevo).toEqual({ tipo: 'fijo', nombre: 'Gimnasio', importe: 30, categoria: 'esencial' })
    expect(plan.deudasNuevas).toEqual([
      { nombre: 'Préstamo', importe: 500, detalle: null, estado: null, estadoTexto: null },
    ])
    expect(plan.datos).toEqual(DATOS_MES_VACIO)
  })
})
