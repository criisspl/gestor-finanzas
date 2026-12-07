import { useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { BotonBorrar } from './BotonBorrar'

/** Borra la cuenta y todos sus datos del servidor (función `borrar_mi_cuenta`). Lo exigen las tiendas de apps. */
export function BorrarCuenta({ db, onBorrada }: { db: SupabaseClient; onBorrada: () => void }) {
  const [estado, setEstado] = useState<'inicio' | 'borrando' | 'error'>('inicio')

  async function borrar() {
    setEstado('borrando')
    const { error } = await db.rpc('borrar_mi_cuenta')
    if (error) return setEstado('error')
    onBorrada()
    await db.auth.signOut({ scope: 'local' })
  }

  return (
    <section className="borrar-cuenta">
      <h2>Borrar mi cuenta</h2>
      <p className="sub">Borra tu cuenta y tus datos cifrados del servidor. No se puede deshacer: si quieres conservarlos, descarga antes una copia cifrada desde Ajustes.</p>
      {estado === 'error' && <p className="aviso" role="alert">No se pudo borrar la cuenta. Inténtalo de nuevo en un rato.</p>}
      {estado === 'borrando' ? <p className="estado">Borrando…</p> : <BotonBorrar className="btn suave" nombre="tu cuenta y todos tus datos" onBorrar={borrar} />}
    </section>
  )
}
