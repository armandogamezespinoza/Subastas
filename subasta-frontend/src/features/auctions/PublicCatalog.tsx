import { Gavel } from 'lucide-react'
import { Button, Card } from '../../components/ui'
import { money, statusLabel, type Auction, type Lot } from '../../lib/format'
import { LotCard } from './LotCard'

interface PublicCatalogProps {
  lots: Lot[]
  auctions: Auction[]
  loading: boolean
  onLot: (lot: Lot) => void
  onLogin: () => void
}

export function PublicCatalog({ lots, auctions, loading, onLot, onLogin }: PublicCatalogProps) {
  const activeAuctions = auctions.filter(a => a.status === 'EN_CURSO').length
  const featured = lots[0]

  return (
    <div className="bg-[#f5f5f7] text-[#1d1d1f]">
      <section className="border-b border-[#e5e5ea] bg-white px-6 py-20 lg:px-12">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[1.35fr_0.85fr]">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-[#1d1d1f] sm:text-5xl">
              Subastas vehiculares con trazabilidad documental.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#6e6e73]">
              Consulta expedientes verificados, registra ofertas en tiempo real y gestiona la adjudicación desde una sola plataforma.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={() => document.getElementById('lotes')?.scrollIntoView({ behavior: 'smooth' })}
              >
                Explorar lotes
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() =>
                  document.getElementById('como-funciona')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Cómo funciona
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-[#e5e5ea] bg-[#f5f5f7] p-6">
            <div className="flex items-center justify-between border-b border-[#e5e5ea] pb-3.5 text-xs text-[#6e6e73]">
              <span>Subastas activas</span>
              <span className="font-mono font-semibold tabular-nums text-[#1d1d1f]">{activeAuctions}</span>
            </div>
            {featured ? (
              <div className="mt-4 flex items-center justify-between gap-4">
                <div>
                  <span className="block font-mono text-xs font-medium text-[#1d1d1f]">
                    Unidad {featured.unitId.slice(0, 8)}
                  </span>
                  <span className="mt-1 inline-block text-xs text-[#6e6e73]">
                    {statusLabel(featured.status)}
                  </span>
                </div>
                <div className="text-right">
                  <small className="block text-[10px] font-medium uppercase tracking-wider text-[#6e6e73]">
                    Puja actual
                  </small>
                  <b className="font-mono text-lg font-semibold tabular-nums text-[#1d1d1f]">
                    {money(featured.currentBid ?? featured.startingPrice)}
                  </b>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#6e6e73]">Sin lotes publicados por el momento.</p>
            )}
          </div>
        </div>
      </section>

      <section id="lotes" className="mx-auto max-w-6xl px-6 py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#1d1d1f]">
              Inventario disponible
            </h2>
            <p className="mt-1 text-xs text-[#6e6e73]">Lotes publicados en subasta.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={onLogin}>
            Crear cuenta para participar
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {loading ? (
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-lg border border-[#e5e5ea] bg-white" />
            ))
          ) : lots.length ? (
            lots.slice(0, 8).map(lot => <LotCard key={lot.id} lot={lot} onClick={() => onLot(lot)} />)
          ) : (
            <Card className="col-span-full flex flex-col items-center gap-2 p-12 text-center text-[#6e6e73]">
              <Gavel className="h-6 w-6 text-[#86868b]" />
              <b className="text-sm font-medium text-[#1d1d1f]">Sin lotes disponibles</b>
            </Card>
          )}
        </div>
      </section>

      <section id="como-funciona" className="border-t border-[#e5e5ea] bg-white px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-8 text-2xl font-semibold tracking-tight text-[#1d1d1f]">
            Proceso de participación
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              ['01', 'Registro y validación', 'Completa tus datos fiscales, adjunta tu documentación y realiza el depósito de garantía.'],
              ['02', 'Consulta y puja', 'Revisa el expediente del lote y registra tus ofertas en sala en tiempo real.'],
              ['03', 'Adjudicación y entrega', 'Realiza el pago de la unidad adjudicada y coordina la entrega en patio.'],
            ].map(([step, title, desc]) => (
              <div key={step} className="rounded-lg border border-[#e5e5ea] bg-[#f5f5f7]/60 p-6">
                <span className="font-mono text-xs font-semibold tabular-nums text-[#0071e3]">{step}</span>
                <h3 className="mt-2.5 text-sm font-semibold text-[#1d1d1f]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6e6e73]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e5e5ea] bg-[#f5f5f7] px-6 py-6 text-xs text-[#6e6e73]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span className="font-semibold tracking-[0.14em] text-[#1d1d1f]">SUBASTA</span>
          <span>© 2026 SUBASTA</span>
        </div>
      </footer>
    </div>
  )
}
