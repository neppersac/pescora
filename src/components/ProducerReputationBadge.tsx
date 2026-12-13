import { useState } from 'react'
import { Star, X } from 'lucide-react'
import {
  getProducerReputation,
  type ResumoReputacao,
} from '../services/reviewService'
import useLoteReviews from '../hooks/useLoteReviews'

type Props = {
  produtorId: string
  especie: string
  tagNfcAtiva: boolean
}

export default function ProducerReputationBadge({ produtorId, especie, tagNfcAtiva }: Props) {
  const reviews = useLoteReviews()
  const reputation = getProducerReputation(produtorId, reviews)
  const speciesRating = reputation.mediaPorEspecie[especie]
  const [detailsOpen, setDetailsOpen] = useState(false)

  if (!reputation.totalAvaliacoes) {
    return <div className="mt-1 inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
      <span>Novo na plataforma</span>
      <span aria-hidden="true">•</span>
      <span>{tagNfcAtiva ? 'Passaporte NFC ativo' : 'Passaporte NFC pendente'}</span>
    </div>
  }

  return <>
    <button
      type="button"
      onClick={() => setDetailsOpen(true)}
      aria-haspopup="dialog"
      aria-label={`Avaliação média ${formatRating(reputation.mediaGeral)} de 5, ${reputation.totalAvaliacoes} avaliações. Abrir detalhes.`}
      className="mt-1 inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-left text-[10px] font-bold text-amber-900 hover:bg-amber-100"
    >
      <Star size={13} className="fill-amber-400 text-amber-500" />
      <span>{formatRating(reputation.mediaGeral)} ({reputation.totalAvaliacoes} {reputation.totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'})</span>
      {speciesRating && <span className="ml-1 border-l border-amber-300 pl-2 font-medium">Nesta espécie: ★ {formatRating(speciesRating.media)}</span>}
    </button>
    {detailsOpen && <ReputationDetails reputation={reputation} onClose={() => setDetailsOpen(false)} />}
  </>
}

function ReputationDetails({ reputation, onClose }: { reputation: ResumoReputacao; onClose: () => void }) {
  return <div className="fixed inset-0 z-[55] flex items-end justify-center bg-navy/60 p-0 sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section role="dialog" aria-modal="true" aria-labelledby="reputation-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-aqua">Reputação do produtor</p>
          <h2 id="reputation-title" className="mt-1 text-xl font-black text-navy">Avaliações de compradores</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar avaliações" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button>
      </header>

      <div className="mt-4 flex items-center gap-3 rounded-xl bg-amber-50 p-4">
        <Star size={30} className="fill-amber-400 text-amber-500" />
        <div><p className="text-2xl font-black text-navy">{formatRating(reputation.mediaGeral)}<span className="ml-1 text-sm font-bold text-slate-500">/ 5</span></p><p className="text-xs text-slate-600">{reputation.totalAvaliacoes} avaliações</p></div>
      </div>

      <div className="mt-5 space-y-4">
        <RatingBar label="Frescor do pescado" rating={reputation.mediaFrescor} />
        <RatingBar label="Pontualidade / cadeia de custódia" rating={reputation.mediaPontualidade} />
      </div>

      <h3 className="mb-3 mt-6 text-sm font-extrabold text-navy">Avaliações recentes</h3>
      <div className="space-y-3">
        {reputation.avaliacoesRecentes.map((review) => <article key={review.id} className="rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="text-xs font-extrabold text-navy">{review.compradorNome}</p><p className="mt-0.5 text-[10px] text-slate-500">{review.especie} · {review.coloniaOuArea}</p></div>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700"><Star size={13} className="fill-amber-400 text-amber-500" />{formatRating(review.notaGeral)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {review.tagsRapidas.map((tag) => <span key={tag} className="rounded-full bg-teal-50 px-2 py-1 text-[9px] font-semibold text-teal-800">{tag}</span>)}
          </div>
          {review.comentario && <p className="mt-2 text-xs leading-5 text-slate-600">{review.comentario}</p>}
          {review.entregaNfcVerificada
            ? <p className="mt-3 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-800">Entrega Verificada via Tag NFC</p>
            : <p className="mt-3 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-bold text-slate-600">{review.id.startsWith('demo-') || review.id.startsWith('seed-sale-') ? 'Dados demonstrativos' : 'Entrega sem validação NFC'}</p>}
        </article>)}
      </div>
      <button type="button" onClick={onClose} className="mt-5 min-h-11 w-full rounded-xl bg-navy text-sm font-bold text-white">Fechar</button>
    </section>
  </div>
}

function RatingBar({ label, rating }: { label: string; rating: number }) {
  return <div>
    <div className="mb-1 flex justify-between text-xs"><span className="font-semibold text-slate-700">{label}</span><b className="text-navy">{formatRating(rating)}/5</b></div>
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, Math.max(0, rating / 5 * 100))}%` }} /></div>
  </div>
}

function formatRating(rating: number): string {
  return rating.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}
