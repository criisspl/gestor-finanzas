const VISTAS = [
  ['movimientos', 'Movimientos'],
  ['partidas', 'Partidas'],
  ['deudas', 'Deudas'],
  ['traspasos', 'Traspasos'],
  ['reglas', 'Reglas'],
  ['ajustes', 'Ajustes'],
] as const satisfies readonly (readonly [string, string])[]
export type Vista = (typeof VISTAS)[number][0]

/** Pestañas para cambiar de vista; el panel de cada una lleva `id="vista-<id>"`. */
export function Vistas({ activa, onElegir }: { activa: Vista; onElegir: (v: Vista) => void }) {
  return (
    <div className="vistas" role="tablist" aria-label="Secciones">
      {VISTAS.map(([id, texto]) => (
        <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={id === activa} aria-controls={`vista-${id}`} tabIndex={id === activa ? 0 : -1}
          onClick={() => onElegir(id)}
          onKeyDown={(e) => {
            const k = VISTAS.findIndex(([v]) => v === id)
            const salto = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!salto) return
            const [siguiente] = VISTAS[(k + salto + VISTAS.length) % VISTAS.length]
            onElegir(siguiente)
            document.getElementById(`tab-${siguiente}`)?.focus()
          }}>
          {texto}
        </button>
      ))}
    </div>
  )
}
