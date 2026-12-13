import { useEffect, useState, type FormEvent } from 'react'
import { Check, Star, X } from 'lucide-react'
import type { Lot } from '../data/mockData'
import {
  getProducerId,
  submitLoteReview,
  type AvaliacaoLote,
} from '../services/reviewService'

const QUICK_TAGS = [
  'Pescado muito fresco',
  'Temperatura ideal na entrega',
  'Passaporte NFC íntegro',
  'Peso exato',
  'Entrega pontual',
]

type Props = {
  isOpen: boolean
  lot: Lot
  onClose: () => void
  compradorPadrao?: string
}

export default function ReviewModal({ isOpen, lot, onClose, compradorPadrao = 'Restaurante de demonstração · Icaraí' }: Props) {
  const [buyer, setBuyer] = useState(compradorPadrao)
  const [notaGeral, setNotaGeral] = useState(0)
  const [notaFrescor, setNotaFrescor] = useState(0)
  const [notaPontualidade, setNotaPontualidade] = useState(0)
  const [tagsRapidas, setTagsRapidas] = useState<string[]>([])
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')
  const [savedReview, setSavedReview] = useState<AvaliacaoLote | null>(null)
  const entregaNfcVerificada = lot.status === 'ENTREGUE'
    && (lot.entregaNfcVerificada ?? Boolean(lot.tagUid && lot.tagSignature && lot.tagPassportUri))
    && Boolean(lot.tagUid && lot.tagSignature && lot.tagPassportUri)

  useEffect(() => {
    if (!isOpen) return
    setBuyer(compradorPadrao)
    setNotaGeral(0)
    setNotaFrescor(0)
    setNotaPontualidade(0)
    setTagsRapidas([])
    setComentario('')
    setError('')
    setSavedReview(null)
  }, [compradorPadrao, isOpen, lot.id])

  if (!isOpen) return null

  const toggleTag = (tag: string) => {
    setTagsRapidas((current) => current.includes(tag) ? current.filter((value) => value !== tag) : [...current, tag])
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!buyer.trim() || !notaGeral || !notaFrescor || !notaPontualidade) {
      setError('Informe o comprador e as três notas para enviar sua avaliação.')
      return
    }
    try {
      const review = submitLoteReview({
        id: createReviewId(),
        loteId: lot.id,
        produtorId: getProducerId(lot.producer),
        produtorNome: lot.producer,
        coloniaOuArea: `${lot.colony} · ${lot.locationName}`,
        especie: lot.species,
        compradorNome: buyer.trim(),
        notaGeral,
        notaFrescor,
        notaPontualidade,
        tagsRapidas,
        comentario: comentario.trim() || undefined,
        dataAvaliacao: new Date().toISOString(),
        entregaNfcVerificada,
      })
      setSavedReview(review)
      setError('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível registrar a avaliação.')
    }
  }

  return <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/60 p-0 sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section role="dialog" aria-modal="true" aria-labelledby="review-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-aqua">Entrega Verificada</p>
          <h2 id="review-title" className="mt-1 text-xl font-black text-navy">Avaliar Pescador e Qualidade do Lote</h2>
          <p className="mt-1 text-xs text-slate-500">{lot.species} · {lot.id} · {lot.producer}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar avaliação" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button>
      </header>

      {savedReview ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-white text-emerald-700"><Check size={25} /></span>
        <h3 className="mt-3 text-lg font-extrabold text-emerald-800">Avaliação registrada</h3>
        <p className="mt-1 text-sm text-slate-600">Sua opinião já atualizou a reputação de {lot.producer} na vitrine.</p>
        <div className="mt-3 flex justify-center gap-1" aria-label={`${savedReview.notaGeral} de 5 estrelas`}>
          {Array.from({ length: 5 }, (_, index) => <Star key={index} size={22} className={index < savedReview.notaGeral ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}
        </div>
        <button type="button" onClick={onClose} className="mt-5 min-h-11 rounded-xl bg-navy px-5 text-sm font-bold text-white">Concluir</button>
      </div> : <form onSubmit={submit} className="space-y-5">
        <label className="block text-xs font-bold text-slate-700">Comprador / estabelecimento
          <input required value={buyer} onChange={(event) => setBuyer(event.target.value)} className="input mt-2" maxLength={100} />
        </label>

        <div className="space-y-4">
          <StarCriterion label="Nota geral" value={notaGeral} onChange={setNotaGeral} required />
          <StarCriterion label="Frescor do pescado" value={notaFrescor} onChange={setNotaFrescor} required />
          <StarCriterion label="Pontualidade / cadeia de custódia" value={notaPontualidade} onChange={setNotaPontualidade} required />
        </div>

        <fieldset>
          <legend className="text-xs font-bold text-slate-700">O que você destacaria?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_TAGS.map((tag) => <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              aria-pressed={tagsRapidas.includes(tag)}
              className={`rounded-full border px-3 py-2 text-[11px] font-semibold transition ${tagsRapidas.includes(tag) ? 'border-aqua bg-teal-50 text-aqua' : 'border-slate-200 bg-white text-slate-600 hover:border-aqua'}`}
            >{tag}</button>)}
          </div>
        </fieldset>

        <label className="block text-xs font-bold text-slate-700">Comentário (opcional)
          <textarea value={comentario} onChange={(event) => setComentario(event.target.value)} maxLength={240} rows={3} className="input mt-2 resize-y" placeholder="Conte brevemente como foi sua experiência." />
          <span className="mt-1 block text-right text-[10px] font-normal text-slate-400">{comentario.length}/240</span>
        </label>

        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
        {!entregaNfcVerificada && <p className="rounded-lg bg-amber-50 p-3 text-[10px] leading-4 text-amber-900">Entrega registrada sem dados NFC vinculados; a avaliação não será identificada como Entrega Verificada.</p>}
        <button type="submit" className="min-h-12 w-full rounded-xl bg-aqua px-4 text-sm font-extrabold text-white hover:bg-teal-600">Enviar Avaliação</button>
      </form>}
    </section>
  </div>
}

function StarCriterion({ label, value, onChange, required }: { label: string; value: number; onChange: (value: number) => void; required: boolean }) {
  return <fieldset>
    <legend className="text-xs font-bold text-slate-700">{label}{required && <span className="ml-1 text-rose-600" aria-hidden="true">*</span>}</legend>
    <div className="mt-1 flex items-center gap-1" role="group" aria-label={`${label}, de 1 a 5 estrelas`}>
      {Array.from({ length: 5 }, (_, index) => {
        const stars = index + 1
        return <button
          key={stars}
          type="button"
          onClick={() => onChange(stars)}
          aria-label={`${stars} ${stars === 1 ? 'estrela' : 'estrelas'}`}
          aria-pressed={value === stars}
          className="rounded p-1 text-amber-400 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-400"
        ><Star size={26} className={value >= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} /></button>
      })}
      <span className="ml-2 text-xs text-slate-500">{value ? `${value}/5` : 'Selecione'}</span>
    </div>
  </fieldset>
}

function createReviewId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `review-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
}
