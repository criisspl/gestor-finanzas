import { useState } from 'react'
import type { AlmacenBoveda } from '../data/boveda.ts'
import { BotonBorrar } from './BotonBorrar'

/**
 * Borra la bóveda cifrada de este dispositivo. También sirve si se olvida la contraseña: no hay forma de recuperarla,
 * así que la única salida es empezar de cero (o importar una copia).
 */
export function BorrarDatos({ borrar, onBorrados }: { borrar: NonNullable<AlmacenBoveda['borrar']>; onBorrados: () => void }) {
  const [error, setError] = useState(false)

  async function confirmar() {
    try {
      await borrar()
      onBorrados()
    } catch {
      setError(true)
    }
  }

  return (
    <section className="borrar-datos">
      <h2>Borrar mis datos</h2>
      <p className="sub">Borra todos tus datos de este dispositivo. No se puede deshacer: si quieres conservarlos, descarga antes una copia cifrada desde Ajustes.</p>
      {error && <p className="aviso" role="alert">No se pudieron borrar los datos. Inténtalo de nuevo.</p>}
      <BotonBorrar className="btn suave" nombre="todos tus datos de este dispositivo" onBorrar={confirmar} />
    </section>
  )
}
