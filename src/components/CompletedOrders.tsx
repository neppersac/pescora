import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PackageCheck, Star } from 'lucide-react'
import type { Lot } from '../data/mockData'
import ReviewModal from './ReviewModal'
import useLoteReviews from '../hooks/useLoteReviews'
import { hasLoteBeenReviewed } from '../services/reviewService'

export default function CompletedOrders({ lots }: { lots: Lot[] }) {
  const reviews = useLoteReviews()
  const [selectedLot, setSelectedLot] = useState<Lot | null>(null)
  const completedLots = lots.filter((lot) => lot.status === 'ENTREGUE')

  return <section className="mx-auto max-w-4xl">
    <div className="mb-7">
      <p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-aqua">Histórico do comprador</p>
      <h1 className="text-3xl font-black tracking-tight text-navy sm:text-4xl">Pedidos concluídos</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Avalie o produtor e a qualidade dos lotes recebidos para atualizar a reputação exibida na vitrine.</p>
    </div>

    {completedLots.length ? <div className="space-y-4">
      {completedLots.map((lot) => {
        const review = reviews.find((item) => item.loteId === lot.id)
        const alreadyReviewed = hasLoteBeenReviewed(lot.id, reviews)
        return <article key={lot.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700"><PackageCheck size={15} /> {lot.entregaNfcVerificada && lot.tagUid && lot.tagSignature && lot.tagPassportUri ? 'Entrega Verificada' : 'Entrega concluída'} · {lot.id}</p>
              <h2 className="mt-2 text-lg font-extrabold text-navy">{lot.species}</h2>
              <p className="mt-1 text-sm text-slate-600">{lot.producer} · {lot.colony}</p>
              {lot.venda && <p className="mt-1 text-xs font-semibold text-slate-600">{lot.venda.compradorNome} · {formatCurrency(lot.venda.valorTotal)}</p>}
              <p className="mt-1 text-xs text-slate-500">{lot.weight} kg · {lot.modalidadeTransporte === 'PROPRIO' ? 'Transporte Próprio' : 'Transporte de Terceiros'}{lot.tagUid ? ` · NTAG215 ${lot.tagUid}` : ''}</p>
              <p className="mt-1 text-xs text-slate-500">{lot.timestampEntrega ? formatDate(lot.timestampEntrega) : 'Data de recebimento indisponível'}</p>
            </div>
            {alreadyReviewed && review ? <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
              <Star size={15} className="fill-amber-400 text-amber-500" /> Avaliado ★ {formatRating(review.notaGeral)}
            </span> : <button
              type="button"
              onClick={() => setSelectedLot(lot)}
              className="min-h-11 w-full shrink-0 rounded-xl bg-aqua px-4 py-2 text-sm font-extrabold text-white hover:bg-teal-600 sm:w-64"
            >Avaliar Pescador e Qualidade do Lote</button>}
          </div>
          <Link to={`/lote/${encodeURIComponent(lot.id)}`} className="mt-4 inline-block text-xs font-bold text-aqua hover:underline">Abrir Passaporte Digital</Link>
        </article>
      })}
    </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <PackageCheck className="mx-auto text-aqua" size={30} />
      <h2 className="mt-3 font-bold text-navy">Nenhum pedido concluído ainda</h2>
      <p className="mt-1 text-sm text-slate-500">As entregas confirmadas aparecerão aqui para avaliação.</p>
    </div>}

    {selectedLot && <ReviewModal isOpen lot={selectedLot} compradorPadrao={selectedLot.venda?.compradorNome ?? selectedLot.confirmadoPor ?? 'Restaurante de demonstração · Icaraí'} onClose={() => setSelectedLot(null)} />}
  </section>
}

function formatRating(value: number) {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}
