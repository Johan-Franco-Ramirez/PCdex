/* PCdex: Muestra el resumen económico autorizado por el servidor, barra general y 8 barras individuales por categoría. */
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  CircuitBoard,
  Cpu,
  Fan,
  HardDrive,
  HelpCircle,
  MemoryStick,
  Monitor,
  Zap,
} from 'lucide-react'
import type { BudgetCategoryBar, BudgetSummary } from '../../services/api'
import { formatCOP } from '../../services/catalog'

const CANONICAL_CATEGORIES: ReadonlyArray<{ key: string; name: string }> = [
  { key: 'cpu', name: 'Procesadores' },
  { key: 'gpu', name: 'Tarjetas gráficas' },
  { key: 'motherboard', name: 'Motherboards' },
  { key: 'ram', name: 'Memoria RAM' },
  { key: 'storage', name: 'Almacenamiento' },
  { key: 'psu', name: 'Fuentes de poder' },
  { key: 'case', name: 'Gabinetes' },
  { key: 'cooler', name: 'Refrigeración' },
]

function categoryIcon(categoryKey: string) {
  switch (categoryKey) {
    case 'cpu':
      return <Cpu size={14} aria-hidden="true" />
    case 'gpu':
      return <Monitor size={14} aria-hidden="true" />
    case 'motherboard':
      return <CircuitBoard size={14} aria-hidden="true" />
    case 'ram':
      return <MemoryStick size={14} aria-hidden="true" />
    case 'storage':
      return <HardDrive size={14} aria-hidden="true" />
    case 'psu':
      return <Zap size={14} aria-hidden="true" />
    case 'case':
      return <Box size={14} aria-hidden="true" />
    default:
      return <Fan size={14} aria-hidden="true" />
  }
}

function economicBadge(summary: BudgetSummary) {
  if (summary.estadoEconomico === 'NO_VERIFICABLE') {
    return {
      label: 'Presupuesto no verificable (faltan precios)',
      tone: 'amber',
      icon: <HelpCircle size={13} aria-hidden="true" />,
    }
  }
  if (summary.estadoEconomico === 'EXCEDIDO') {
    return {
      label: 'Supera el presupuesto',
      tone: 'amber',
      icon: <AlertTriangle size={13} aria-hidden="true" />,
    }
  }
  return {
    label: 'Dentro del presupuesto',
    tone: 'cyan',
    icon: <CheckCircle2 size={13} aria-hidden="true" />,
  }
}

function resolveCategoryBars(summary: BudgetSummary): BudgetCategoryBar[] {
  if (summary.barrasCategorias && summary.barrasCategorias.length > 0) {
    return summary.barrasCategorias
  }
  const byCategory = new Map(summary.repartoPorCategoria.map(row => [row.categoria, row]))
  const priorities = summary.estrategiaPerfil?.categoriasPrioritarias ?? []
  return CANONICAL_CATEGORIES.map(({ key, name }) => {
    const row = byCategory.get(key)
    const prioIdx = priorities.indexOf(key)
    const esPrioritaria = prioIdx !== -1
    if (!row) {
      return {
        categoria: key,
        nombreCategoria: name,
        seleccionado: false,
        opcional: key === 'gpu' && (summary.estrategiaPerfil?.perfil === 'oficina' || summary.estrategiaPerfil?.perfil === 'estudio'),
        esPrioritaria,
        prioridadOrden: esPrioritaria ? prioIdx + 1 : null,
        componenteId: null,
        componenteNombre: null,
        cantidad: 0,
        precio: null,
        porcentajeDelPresupuesto: 0,
        estadoPrecio: 'SIN_SELECCION',
        tipoPrecio: null,
        fuentePrecio: null,
        fechaReferencia: null,
        notaEstado: 'Sin componente seleccionado',
      }
    }
    return {
      categoria: key,
      nombreCategoria: row.nombreCategoria || name,
      seleccionado: true,
      opcional: false,
      esPrioritaria,
      prioridadOrden: esPrioritaria ? prioIdx + 1 : null,
      componenteId: row.componenteId,
      componenteNombre: row.componenteNombre,
      cantidad: 1,
      precio: row.precio,
      porcentajeDelPresupuesto: row.porcentajeDelPresupuesto,
      estadoPrecio: row.precio === null ? 'DESCONOCIDO' : 'CONOCIDO',
      tipoPrecio: row.tipoPrecio,
      fuentePrecio: row.fuentePrecio,
      fechaReferencia: row.fechaReferencia,
      notaEstado: row.precio === null ? 'Precio desconocido (no se asume como cero)' : row.tipoPrecio === 'DEMO' ? 'Precio demostrativo' : 'Precio estimado',
    }
  })
}

export default function BudgetSummaryPanel({ summary }: { summary: BudgetSummary }) {
  const badge = economicBadge(summary)
  const rawPercent = summary.porcentajeUtilizado ?? summary.porcentajeConocido
  const safePercent = Number.isFinite(rawPercent) ? Math.max(0, rawPercent) : 0
  const percentBar = Math.min(100, safePercent)
  const categoryBars = resolveCategoryBars(summary)

  return (
    <section className="budget-summary" aria-label="Resumen económico del servidor">
      <div className="budget-summary-head">
        <strong>Estado económico (servidor)</strong>
        <span className={`chip ${badge.tone}`}>
          {badge.icon}
          <span style={{ marginLeft: 5 }}>{badge.label}</span>
        </span>
      </div>

      <dl className="budget-metrics">
        <div>
          <dt>Presupuesto inicial</dt>
          <dd>{formatCOP(summary.presupuesto)}</dd>
        </div>
        <div>
          <dt>{summary.presupuestoVerificable ? 'Total estimado' : 'Total completo'}</dt>
          <dd>{summary.total !== null ? formatCOP(summary.total) : 'No verificable'}</dd>
        </div>
        {!summary.presupuestoVerificable && (
          <div>
            <dt>Subtotal conocido ({summary.componentesConPrecio}/{summary.componentesSeleccionados})</dt>
            <dd>{formatCOP(summary.subtotalConocido)}</dd>
          </div>
        )}
        <div>
          <dt>Saldo restante</dt>
          <dd>
            {summary.saldoRestante !== null
              ? summary.saldoRestante >= 0
                ? formatCOP(summary.saldoRestante)
                : `−${formatCOP(Math.abs(summary.saldoRestante))}`
              : 'No verificable'}
          </dd>
        </div>
        <div>
          <dt>Exceso</dt>
          <dd>
            {summary.exceso !== null
              ? formatCOP(summary.exceso)
              : summary.excesoConocido > 0
                ? `${formatCOP(summary.excesoConocido)} (solo piezas con precio)`
                : 'No verificable'}
          </dd>
        </div>
        <div>
          <dt>Porcentaje utilizado</dt>
          <dd>
            {summary.porcentajeUtilizado !== null
              ? `${summary.porcentajeUtilizado.toFixed(2)} %`
              : `${safePercent.toFixed(2)} % (parcial)`}
          </dd>
        </div>
        <div>
          <dt>Componentes</dt>
          <dd>
            {summary.componentesSeleccionados} sel. · {summary.componentesConPrecio} con precio · {summary.componentesSinPrecio} sin precio
          </dd>
        </div>
      </dl>

      <div className="budget-bar-block">
        <div className="budget-bar-label">
          <span>Uso general del presupuesto</span>
          <strong>
            {summary.porcentajeUtilizado !== null
              ? `${summary.porcentajeUtilizado.toFixed(2)} %`
              : `${safePercent.toFixed(2)} % (parcial · faltan precios)`}
          </strong>
        </div>
        <div
          className="budget-bar"
          role="progressbar"
          aria-label="Porcentaje del presupuesto utilizado"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percentBar)}
          aria-valuetext={
            summary.porcentajeUtilizado !== null
              ? `${summary.porcentajeUtilizado.toFixed(2)} % del presupuesto`
              : `${safePercent.toFixed(2)} % conocido parcial`
          }
        >
          <div
            className={
              summary.estadoEconomico === 'EXCEDIDO'
                ? 'budget-bar-fill exceeded'
                : summary.estadoEconomico === 'NO_VERIFICABLE'
                  ? 'budget-bar-fill unverified'
                  : 'budget-bar-fill'
            }
            style={{ width: `${percentBar}%` }}
          />
        </div>
      </div>

      {summary.estadoEconomico === 'EXCEDIDO' && summary.exceso !== null && summary.exceso > 0 && (
        <p className="field-error budget-alert-note" role="status">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>
            El ensamble supera el presupuesto inicial en <strong>{formatCOP(summary.exceso)}</strong> ({safePercent.toFixed(2)} %). La barra visual se ajusta al 100 % del ancho disponible.
          </span>
        </p>
      )}

      {!summary.presupuestoVerificable && (
        <p className="field-error budget-alert-note" role="status">
          <HelpCircle size={14} aria-hidden="true" />
          <span>
            Hay {summary.componentesSinPrecio} componente(s) sin precio estipulado. Un precio desconocido nunca equivale a cero; los porcentajes conocidos son parciales.
          </span>
        </p>
      )}

      {summary.estrategiaPerfil && (
        <div className="budget-strategy">
          <small>
            <strong>Estrategia real del perfil ({summary.estrategiaPerfil.perfil}):</strong> {summary.estrategiaPerfil.descripcion}
          </small>
        </div>
      )}

      <div className="budget-categories-section" aria-label="Barras individuales por categoría">
        <div className="budget-categories-head">
          <strong>Distribución real por categoría (8 categorías)</strong>
          <small>Porcentaje calculado sobre {formatCOP(summary.presupuesto)}</small>
        </div>
        <ul className="budget-category-bars">
          {categoryBars.map(bar => {
            const pct = bar.porcentajeDelPresupuesto
            const validPct = pct !== null && Number.isFinite(pct) ? Math.max(0, pct) : 0
            const barWidth = Math.min(100, validPct)
            const exceededCat = validPct > 100

            return (
              <li
                key={bar.categoria}
                className={`budget-cat-item ${bar.seleccionado ? '' : 'empty'} ${bar.estadoPrecio === 'DESCONOCIDO' ? 'unknown' : ''}`}
              >
                <div className="budget-cat-top">
                  <div className="budget-cat-title">
                    <span className="budget-cat-icon">{categoryIcon(bar.categoria)}</span>
                    <strong>{bar.nombreCategoria}</strong>
                    {bar.esPrioritaria && (
                      <span className="chip cyan">Prioridad {bar.prioridadOrden ?? ''}</span>
                    )}
                    {bar.opcional && !bar.seleccionado && (
                      <span className="chip">Opcional</span>
                    )}
                  </div>
                  <div className="budget-cat-values">
                    <span>
                      {bar.estadoPrecio === 'CONOCIDO' && bar.precio !== null
                        ? formatCOP(bar.precio)
                        : bar.estadoPrecio === 'DESCONOCIDO'
                          ? 'Precio desconocido'
                          : '—'}
                    </span>
                    <strong>
                      {bar.estadoPrecio === 'CONOCIDO' && pct !== null
                        ? `${pct.toFixed(1)} %`
                        : bar.estadoPrecio === 'DESCONOCIDO'
                          ? 'N/D'
                          : '0.0 %'}
                    </strong>
                  </div>
                </div>
                <div className="budget-cat-sub">
                  <span>{bar.componenteNombre ?? bar.notaEstado}</span>
                  <span className="budget-cat-state">
                    {bar.estadoPrecio === 'CONOCIDO'
                      ? bar.tipoPrecio === 'DEMO'
                        ? 'Precio demostrativo'
                        : 'Precio estimado'
                      : bar.estadoPrecio === 'DESCONOCIDO'
                        ? 'Sin precio · parcial'
                        : bar.opcional
                          ? 'Gráficos integrados / opcional'
                          : 'Sin selección'}
                  </span>
                </div>
                <div
                  className="budget-bar budget-bar--category"
                  role="progressbar"
                  aria-label={`${bar.nombreCategoria}: uso del presupuesto`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(barWidth)}
                  aria-valuetext={
                    pct !== null ? `${pct.toFixed(1)} % del presupuesto` : 'Precio desconocido'
                  }
                >
                  <div
                    className={
                      exceededCat
                        ? 'budget-bar-fill exceeded'
                        : bar.estadoPrecio === 'DESCONOCIDO'
                          ? 'budget-bar-fill unverified'
                          : !bar.seleccionado
                            ? 'budget-bar-fill empty'
                            : 'budget-bar-fill'
                    }
                    style={{ width: `${bar.estadoPrecio === 'DESCONOCIDO' ? 100 : barWidth}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
