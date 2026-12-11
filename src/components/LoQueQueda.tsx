import { euros } from '../domain/formato.ts'
import { gastadoEn, ordenarPartidas } from '../domain/partidas.ts'
import { redondear } from '../domain/reglas.ts'
import type { GastoVariable, Partida } from '../domain/tipos.ts'
import { Importe } from './Importe'

/** Lo que queda en cada partida del mes, para mirarlo de un vistazo antes de gastar. */
export function LoQueQueda({
  partidas,
  gastos,
  diaInicio,
}: {
  partidas: Partida[]
  gastos: GastoVariable[]
  diaInicio: number
}) {
  if (!partidas.length) return null
  return (
    <section aria-labelledby="t-queda">
      <div className="head">
        <h2 id="t-queda">Lo que te queda</h2>
      </div>
      <ul className="lista simple">
        {ordenarPartidas(partidas).map((p) => {
          const queda = redondear(p.importe - gastadoEn(p, gastos, diaInicio))
          return (
            <li key={p.id}>
              <div className="nombre">{p.nombre}</div>
              {queda < 0 ? <span className="num mal">te pasas {euros(-queda)}</span> : <Importe valor={queda} />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
