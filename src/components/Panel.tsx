import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Repositorio } from '../data/repositorio'
import { useFinanzas } from '../hooks/useFinanzas'
import { calcularReglas, resumirMes } from '../domain/reglas'
import {
  arrastre,
  datosMes,
  ingresoDe,
  listaMeses,
  planTraspasos,
  prepararCierre,
  type DatosCiclo,
} from '../domain/cierre.ts'
import { diasDesdeInicio, fechaEnMes, mesDeFecha } from '../domain/ciclo.ts'
import { hoy, moverMes, nombreMes } from '../domain/formato.ts'
import { cobrosPendientes, totalCobros } from '../domain/deudas.ts'
import { pendientesPago } from '../domain/partidas.ts'
import type { GastoFijo, GastoVariable, Ingreso } from '../domain/tipos'
import { Resumen } from './Resumen'
import { Reglas } from './Reglas'
import { ApuntarGasto } from './ApuntarGasto'
import { GastosDelMes } from './GastosDelMes'
import { ListaMensual, Formulario } from './ListaMensual'
import { PatrimonioAcumulado } from './PatrimonioAcumulado'
import { RecibosDelMes } from './RecibosDelMes'
import { Pestanas } from './Pestanas'
import { Traspasos } from './Traspasos'
import { LoQueQueda } from './LoQueQueda'
import { Vistas, type Vista } from './Vistas'
import { ResumenCuentas } from './ResumenCuentas'
import { CambiarContrasena } from './CambiarContrasena'
import type { OrigenDatos } from './CopiaDatos.tsx'

// Secciones secundarias o pesadas: se cargan en un chunk aparte
const Cobros = lazy(() => import('./Cobros').then((m) => ({ default: m.Cobros })))
const Reparto = lazy(() => import('./Reparto').then((m) => ({ default: m.Reparto })))
const Deudas = lazy(() => import('./Deudas').then((m) => ({ default: m.Deudas })))
const Notas = lazy(() => import('./Notas').then((m) => ({ default: m.Notas })))
const CierreMes = lazy(() => import('./CierreMes').then((m) => ({ default: m.CierreMes })))
const Ajustes = lazy(() => import('./Ajustes').then((m) => ({ default: m.Ajustes })))

const cargandoSeccion = <p className="estado">Cargando…</p>

/** Días desde el inicio del mes en los que se ofrece «Ha llegado la nómina» sin tener que pedirlo. */
const DIAS_CIERRE = 5

/** Pantalla principal con los datos de la persona que ha entrado. */
export function Panel({
  repo,
  onCambiarAlmacenamiento,
  origen,
  onImportado,
}: {
  repo: Repositorio
  onCambiarAlmacenamiento: () => void
  origen: OrigenDatos
  onImportado: () => void
}) {
  const f = useFinanzas(repo)
  const dia = f.ajustes.diaInicio
  const actual = mesDeFecha(hoy(), dia)
  const [elegido, setElegido] = useState<string | null>(null)
  const [cierreAbierto, setCierreAbierto] = useState(false)
  const [vista, setVista] = useState<Vista>('movimientos')
  const [hecho, setHecho] = useState<string | null>(null)
  const mes = elegido ?? actual

  const ingresos = f.movimientos.filter((m): m is Ingreso => m.tipo === 'ingreso')
  const fijos = f.movimientos.filter((m): m is GastoFijo => m.tipo === 'fijo')
  const todosGastos = f.movimientos.filter((m): m is GastoVariable => m.tipo === 'gasto')
  const variables = todosGastos.filter((m) => fechaEnMes(m.fecha, mes, dia))
  const ingresoBase = ingresos.reduce((a, i) => a + i.importe, 0)
  const ciclo: DatosCiclo = {
    diaInicio: dia,
    partidas: f.partidas,
    gastos: todosGastos,
    meses: f.meses,
    ingresoBase,
    hoy: hoy(),
  }
  const datos = datosMes(f.meses, mes)
  const ingresoMes = ingresoDe(mes, ciclo)

  const resumen = resumirMes(f.movimientos, mes, { diaInicio: dia, ingreso: ingresoMes })
  const reglas = calcularReglas(resumen, f.patrimonio)
  const partidasMes = f.partidas.filter((p) => p.mes === mes)

  const existentes = listaMeses(f.partidas, f.meses)
  const ultimo = existentes[existentes.length - 1]
  const pestanas = existentes.includes(actual) ? existentes : [...existentes, actual].sort()
  const siguiente = moverMes(pestanas[pestanas.length - 1] ?? actual, 1)
  const copiarDe = existentes.filter((m) => m < siguiente).pop() ?? null

  // Al llegar el inicio de un mes de nómina que aún no existe, se crea copiando las partidas del último
  const creando = useRef(false)
  const crearMes = f.crearMes
  const cargando = f.cargando
  useEffect(() => {
    if (cargando || creando.current || !ultimo || ultimo >= actual) return
    creando.current = true
    crearMes(actual, ultimo).finally(() => {
      creando.current = false
    })
  }, [cargando, ultimo, actual, crearMes])

  if (f.cargando) return <p className="estado">Cargando tus datos…</p>

  const error = f.error && (
    <p className="estado error" role="alert">
      {f.error}
    </p>
  )

  if (!ingresos.length) {
    return (
      <>
        {error}
        <div className="bienvenida">
          <h2>Empieza por tu ingreso mensual</h2>
          <ol>
            <li>Apunta lo que cobras al mes (nómina, extras…).</li>
            <li>Añade tus gastos fijos: alquiler, recibos, suscripciones.</li>
            <li>Durante el mes, apunta los gastos variables y lo que inviertes.</li>
          </ol>
          <Formulario tipo="ingreso" onGuardar={(d) => f.crear({ tipo: 'ingreso', ...d })} />
        </div>
      </>
    )
  }

  const cuentas = f.ajustes.cuentas
  const automatico = mes === actual && !datos.nominaRecibida && diasDesdeInicio(mes, dia, hoy()) <= DIAS_CIERRE
  const cerrar = async (entrada: Parameters<typeof prepararCierre>[1]) => {
    const plan = prepararCierre(mes, entrada, {
      ciclo,
      fijos,
      recibos: f.recibos,
      cobros: f.cobros,
      cuentas,
      deudas: f.deudas,
    })
    const resumenCierre = await f.cerrarMes(mes, plan)
    if (resumenCierre) setHecho(resumenCierre.join(' · ') || 'Guardado')
    return resumenCierre
  }
  const cierre = (automatico || cierreAbierto) && (
    <Suspense fallback={cargandoSeccion}>
      <CierreMes
        key={mes}
        nombreMes={nombreMes(mes).toLowerCase()}
        datos={datos}
        cuentas={cuentas}
        nominaPrevista={ingresoMes}
        onGuardar={cerrar}
        onCerrar={() => setCierreAbierto(false)}
      />
    </Suspense>
  )
  const botonCierre = !cierre && (
    <button
      type="button"
      className="anadir"
      onClick={() => {
        setCierreAbierto(true)
        setVista('traspasos')
        setHecho(null)
      }}
    >
      ¿Ha llegado la nómina de {nombreMes(mes).toLowerCase()}? Apuntarla aquí
    </button>
  )
  const arrastreMes = arrastre(mes, ciclo)
  const plan = datos.nominaRecibida ? planTraspasos(cuentas, partidasMes, ingresoMes, arrastreMes) : null
  const traspasos = plan && <Traspasos plan={plan} nomina={ingresoMes} arrastre={arrastreMes} />
  const cuentasResumen = cuentas[0] && (
    <ResumenCuentas
      cuentaNomina={cuentas[0].nombre}
      saldo={datos.saldos[cuentas[0].id] ?? null}
      falta={pendientesPago(fijos, f.recibos, mes).total}
      porCobrar={totalCobros(cobrosPendientes(f.cobros, mes))}
    />
  )
  const panel = (id: Vista, contenido: ReactNode) =>
    vista === id && (
      <div className="vista" role="tabpanel" id={`vista-${id}`} aria-labelledby={`tab-${id}`}>
        {contenido}
      </div>
    )

  return (
    <>
      {error}
      <Pestanas
        meses={pestanas}
        activo={mes}
        siguiente={siguiente}
        onElegir={setElegido}
        onAdelantar={async () => {
          if (await f.crearMes(siguiente, copiarDe)) setElegido(siguiente)
        }}
      />
      {botonCierre}
      {hecho && (
        <p className="estado" role="status">
          {hecho}
        </p>
      )}
      <Vistas activa={vista} onElegir={setVista} />
      {panel(
        'movimientos',
        <>
          <ApuntarGasto
            partidas={f.partidas}
            diaInicio={dia}
            cuentas={f.ajustes.cuentas}
            onApuntar={async (m) => {
              const nuevo = await f.apuntarGasto(m)
              if (nuevo?.tipo === 'gasto') setElegido(mesDeFecha(nuevo.fecha, dia))
              return nuevo
            }}
          />
          <LoQueQueda partidas={partidasMes} gastos={todosGastos} diaInicio={dia} />
          <GastosDelMes
            gastos={variables}
            partidas={f.partidas}
            cuentas={f.ajustes.cuentas}
            mes={mes}
            onBorrar={f.borrarGasto}
          />
        </>,
      )}
      {panel(
        'partidas',
        <>
          <Suspense fallback={cargandoSeccion}>
            <Reparto
              mes={mes}
              partidas={partidasMes}
              gastos={todosGastos}
              ingreso={resumen.ingreso}
              diaInicio={dia}
              cuentas={f.ajustes.cuentas}
              onCrear={f.crearPartida}
              onActualizar={f.actualizarPartida}
              onBorrar={f.borrarPartida}
            />
          </Suspense>
          <RecibosDelMes fijos={fijos} recibos={f.recibos} mes={mes} onMarcar={f.marcarRecibo} />
          <Suspense fallback={cargandoSeccion}>
            <Notas notas={f.notas} onCrear={f.crearNota} onActualizar={f.actualizarNota} onBorrar={f.borrarNota} />
          </Suspense>
          <ListaMensual
            tipo="ingreso"
            titulo="Ingresos mensuales"
            items={ingresos}
            textoVacio="Sin ingresos todavía."
            textoAnadir="+ Añadir ingreso"
            onCrear={f.crear}
            onActualizar={f.actualizar}
            onBorrar={f.borrar}
          />
          <ListaMensual
            tipo="fijo"
            titulo="Gastos fijos"
            subtitulo="Lo que pagas todos los meses. Cuentan en cada mes automáticamente."
            items={fijos}
            textoVacio="Sin gastos fijos todavía."
            textoAnadir="+ Añadir gasto fijo"
            onCrear={f.crear}
            onActualizar={f.actualizar}
            onBorrar={f.borrar}
          />
        </>,
      )}
      {panel(
        'deudas',
        <>
          <Suspense fallback={cargandoSeccion}>
            <Deudas
              deudas={f.deudas}
              pagos={f.pagos}
              partidas={f.partidas}
              diaInicio={dia}
              onCrear={f.crearDeuda}
              onActualizar={f.actualizarDeuda}
              onBorrar={f.borrarDeuda}
              onPagar={f.pagarDeuda}
              onBorrarPago={f.borrarPago}
            />
          </Suspense>
          <Suspense fallback={cargandoSeccion}>
            <Cobros
              mes={mes}
              cobros={f.cobros}
              onCrear={f.crearCobro}
              onActualizar={f.actualizarCobro}
              onBorrar={f.borrarCobro}
              onCobrar={f.cobrar}
            />
          </Suspense>
        </>,
      )}
      {panel(
        'traspasos',
        <>
          {cierre}
          {traspasos ??
            (!cierre && (
              <p className="vacio">
                Cuando cobres la nómina de {nombreMes(mes).toLowerCase()}, apúntala y aquí verás cuánto transferir a
                cada cuenta.
              </p>
            ))}
          {cuentasResumen}
        </>,
      )}
      {panel(
        'reglas',
        <>
          <Resumen resumen={resumen} mes={mes} />
          <Reglas reglas={reglas} />
          <PatrimonioAcumulado patrimonio={f.patrimonio} onGuardar={f.guardarPatrimonio} />
        </>,
      )}
      {panel(
        'ajustes',
        <>
          <Suspense fallback={cargandoSeccion}>
            <Ajustes
              ajustes={f.ajustes}
              onGuardar={f.guardarAjustes}
              onCambiarAlmacenamiento={onCambiarAlmacenamiento}
              origen={origen}
              onImportado={onImportado}
            />
          </Suspense>
          {repo.cambiarContrasena && <CambiarContrasena onCambiar={repo.cambiarContrasena} />}
        </>,
      )}
    </>
  )
}
