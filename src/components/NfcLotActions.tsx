import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Check, LoaderCircle, LockKeyhole, Nfc, PackageCheck, ShieldAlert, Star, X } from 'lucide-react'
import { environmentalData, type Lot, type ProducerRating } from '../data/mockData'
import {
  PASSPORT_DEMO_NOTICE,
  verifyNfcPassport,
  type PassportVerification,
} from '../services/cryptoTraceService'
import {
  getNfcAvailability,
  NfcServiceError,
  readLotFromNfc,
  simulatePassportRead,
  simulateLotWrite,
  writeLotToNfc,
  type NfcReadResult,
  type SimulationScenario,
} from '../services/nfcService'

type Props = {
  lot: Lot
  onUpdateLot: (lot: Lot) => void
}

export default function NfcLotActions({ lot, onUpdateLot }: Props) {
  const [writeOpen, setWriteOpen] = useState(false)
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [readResult, setReadResult] = useState<NfcReadResult | null>(null)
  const [verification, setVerification] = useState<PassportVerification | null>(null)
  const [buyer, setBuyer] = useState('')
  const [receiptDone, setReceiptDone] = useState(false)
  const [locationNote, setLocationNote] = useState('')
  const operation = useRef<AbortController | null>(null)
  const availability = getNfcAvailability()
  const authenticated = verification?.status === 'AUTHENTIC'
  const canWrite = lot.status === 'COLETADO' || !lot.tagPassportUri

  useEffect(() => () => operation.current?.abort(), [])

  const openWrite = () => {
    setError('')
    setWriteOpen(true)
  }

  const openDelivery = () => {
    setError('')
    setReadResult(null)
    setVerification(null)
    setReceiptDone(false)
    setLocationNote('')
    setDeliveryOpen(true)
  }

  const runWrite = async (simulated: boolean) => {
    setBusy(true)
    setError('')
    const controller = new AbortController()
    operation.current = controller
    try {
      const result = simulated
        ? await simulateLotWrite(lot)
        : await writeLotToNfc(lot, controller.signal)
      onUpdateLot({
        ...lot,
        tagUid: result.uid,
        tagSignature: result.signature,
        tagPassportUri: result.passportUri,
        status: 'EM_TRANSITO',
      })
    } catch (caught) {
      if (!(caught instanceof NfcServiceError && caught.code === 'CANCELLED')) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível gravar o Passaporte Digital.')
      }
    } finally {
      operation.current = null
      setBusy(false)
    }
  }

  const runPhysicalRead = async () => {
    await runRead(async (signal) => readLotFromNfc(signal))
  }

  const runSimulatedRead = async (scenario: SimulationScenario) => {
    await runRead(async () => simulatePassportRead(lot, scenario), scenario)
  }

  const runRead = async (
    read: (signal?: AbortSignal) => Promise<NfcReadResult> | NfcReadResult,
    scenario?: SimulationScenario,
  ) => {
    setBusy(true)
    setError('')
    setReadResult(null)
    setVerification(null)
    const controller = new AbortController()
    operation.current = controller
    try {
      const result = await read(controller.signal)
      const verificationLot = scenario === 'REUSE' && lot.status !== 'ENTREGUE'
        ? { ...lot, status: 'ENTREGUE' as const, timestampEntrega: new Date().toISOString() }
        : lot
      const resultStatus = await verifyNfcPassport(result.uid, result.params, verificationLot)
      setReadResult(result)
      setVerification(resultStatus)
      if (resultStatus.status === 'CLONE_DETECTED') setError(resultStatus.message)
    } catch (caught) {
      if (!(caught instanceof NfcServiceError && caught.code === 'CANCELLED')) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível validar o Passaporte Digital.')
      }
    } finally {
      operation.current = null
      setBusy(false)
    }
  }

  const confirmDelivery = async () => {
    if (!authenticated || !buyer.trim()) return
    setBusy(true)
    const timestampEntrega = new Date().toISOString()
    const deliveryCoordinates = await getCurrentCoordinates()
    setLocationNote(deliveryCoordinates
      ? 'Localização da entrega registrada.'
      : 'Entrega confirmada; localização indisponível ou sem permissão.')
    onUpdateLot({
      ...lot,
      status: 'ENTREGUE',
      timestampEntrega,
      confirmadoPor: buyer.trim(),
      deliveryCoordinates,
    })
    setReceiptDone(true)
    setBusy(false)
  }

  const saveProducerRating = (stars: number) => {
    if (lot.status !== 'ENTREGUE' || lot.producerRating) return
    onUpdateLot({
      ...lot,
      producerRating: {
        stars,
        ratedAt: new Date().toISOString(),
        ratedBy: lot.confirmadoPor || buyer.trim() || 'Comprador',
      },
    })
  }

  return (
    <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-navy"><Nfc size={18} className="text-aqua" /> Tag NFC de Rastreabilidade</div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${lot.status === 'ENTREGUE' ? 'bg-emerald-100 text-emerald-800' : lot.status === 'EM_TRANSITO' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-700'}`}>{lot.status.replace('_', ' ')}</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {lot.tagUid ? `UID vinculado: ${lot.tagUid}` : 'Este lote ainda não tem uma Tag NFC de Rastreabilidade vinculada.'}
        </p>
      </div>
      <button
        type="button"
        onClick={openWrite}
        disabled={!canWrite}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-aqua disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Nfc size={17} /> Gravar Passaporte Digital na Tag NFC
      </button>
      <button
        type="button"
        onClick={openDelivery}
        disabled={!lot.tagUid}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-aqua bg-white px-4 text-sm font-bold text-aqua hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <PackageCheck size={17} /> Validar Cadeia de Custódia
      </button>
      <p className="text-[10px] leading-4 text-slate-500 sm:col-span-2">
        {availability.message} {PASSPORT_DEMO_NOTICE}
      </p>

      {writeOpen && <Modal title="Gravar Passaporte Digital" onClose={() => { operation.current?.abort(); setWriteOpen(false) }}>
        <div className="space-y-4">
          <div className="rounded-xl bg-teal-50 p-4 text-center">
            <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full bg-white text-aqua"><Nfc size={25} /></div>
            <p className="text-sm font-bold text-navy">Aproxime o celular da Tag NFC de Rastreabilidade...</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">O UID físico será lido antes de gerar o HMAC e gravar a URI assinada.</p>
          </div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {lot.tagPassportUri && <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
            <Check size={15} className="mr-1 inline" /> Passaporte Digital vinculado · UID {lot.tagUid} · HMAC {lot.tagSignature}
          </div>}
          <button type="button" disabled={busy} onClick={() => void runWrite(false)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-aqua px-4 text-sm font-bold text-white disabled:opacity-50">
            {busy ? <><LoaderCircle className="animate-spin" size={17} /> Aguardando Tag NFC...</> : <><Nfc size={17} /> Iniciar gravação NFC</>}
          </button>
          {busy && <button type="button" onClick={() => operation.current?.abort()} className="w-full text-xs font-semibold text-slate-500 underline">Cancelar operação</button>}
          <button type="button" disabled={busy} onClick={() => void runWrite(true)} className="mx-auto block text-[11px] font-semibold text-slate-400 underline decoration-dotted underline-offset-2 disabled:opacity-50">
            Simular gravação (emulador / bancada)
          </button>
        </div>
      </Modal>}

      {deliveryOpen && <Modal title="Verificar Passaporte Digital" onClose={() => { operation.current?.abort(); setDeliveryOpen(false) }}>
        {receiptDone ? <div className="space-y-4 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Check size={28} /></span>
          <h3 className="text-lg font-extrabold text-emerald-800">Cadeia de Custódia Verificada</h3>
          <div className="rounded-xl bg-slate-50 p-4 text-left text-xs leading-6 text-slate-700">
            <p><b>Lote:</b> {lot.id} · {lot.species}</p>
            <p><b>Recebido por:</b> {lot.confirmadoPor}</p>
            <p><b>Data/hora:</b> {lot.timestampEntrega ? formatDate(lot.timestampEntrega) : '—'}</p>
            <p><b>UID verificado:</b> {lot.tagUid}</p>
            <p>{locationNote}</p>
          </div>
          <ProducerRatingCard rating={lot.producerRating} onSave={saveProducerRating} />
          <button type="button" onClick={() => setDeliveryOpen(false)} className="min-h-11 w-full rounded-xl bg-navy font-bold text-white">Concluir</button>
        </div> : <div className="space-y-4">
          {lot.status === 'ENTREGUE' && <ReplayMessage deliveredAt={lot.timestampEntrega} />}
          {lot.status === 'ENTREGUE' && <ProducerRatingCard rating={lot.producerRating} onSave={saveProducerRating} />}
          <div className="rounded-xl bg-canvas p-3 text-xs leading-5 text-slate-600">
            Aproxime a Tag NFC para comparar UID, assinatura HMAC e registro local do lote.
            <span className="mt-1 block font-semibold text-navy">{availability.message}</span>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-4 text-amber-900">{PASSPORT_DEMO_NOTICE}</div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {verification?.status === 'AUTHENTIC' && readResult && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800"><BadgeCheck size={19} /> {readResult.simulated ? 'HMAC válido — demonstração' : 'Tag NFC Autêntica — Cadeia de Custódia Verificada'}</div>
            <p className="mt-2 text-[10px] font-bold text-amber-800">Verificação no cliente: não comprova resistência a clonagem em produção.</p>
            <p className="mt-2 text-xs text-emerald-800">{lot.species} · {lot.producer}</p>
            <p className="text-xs text-emerald-800">Colônia {lot.colony} · {lot.locationName}</p>
            <p className="mt-1 text-xs text-emerald-800">Origem: {formatDate(lot.timestampOrigem)} · Água: {lot.waterStatus}</p>
            <p className="text-xs text-emerald-800">Ambiente: {environmentalData.waterTemperature} · salinidade {environmentalData.salinity}</p>
            <p className="mt-2 text-[10px] text-emerald-700">UID: {partialUid(verification.physicalTagUid)} · HMAC: {verification.signature}</p>
          </div>}
          {verification?.status === 'CLONE_DETECTED' && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900">
            <div className="flex items-center gap-2 text-sm font-extrabold"><ShieldAlert size={19} /> Possível Clonagem ou Adulteração Detectada</div>
            <p className="mt-2 text-xs leading-5">{verification.message}. A assinatura não corresponde ao UID físico lido; o recebimento está bloqueado.</p>
            {verification.signature && <p className="mt-2 break-all font-mono text-[10px]">HMAC encontrado: {verification.signature}</p>}
          </div>}
          {verification?.status === 'ALREADY_DELIVERED' && <ReplayMessage deliveredAt={verification.deliveredAt} />}

          <button type="button" disabled={busy} onClick={() => void runPhysicalRead()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-aqua px-4 text-sm font-bold text-white disabled:opacity-50">
            {busy ? <><LoaderCircle className="animate-spin" size={17} /> Validando Tag NFC...</> : <><Nfc size={17} /> Ler Tag NFC agora</>}
          </button>
          {busy && <button type="button" onClick={() => operation.current?.abort()} className="w-full text-xs font-semibold text-slate-500 underline">Cancelar leitura</button>}
          {lot.tagPassportUri && <div className="space-y-2 border-t border-slate-200 pt-3">
            <p className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Cenários de demonstração</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <button type="button" disabled={busy} onClick={() => void runSimulatedRead('AUTHENTIC')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 text-[10px] font-bold text-emerald-800 disabled:opacity-50">Leitura válida</button>
              <button type="button" disabled={busy} onClick={() => void runSimulatedRead('CLONE')} className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-[10px] font-bold text-rose-800 disabled:opacity-50">Simular clonagem</button>
              <button type="button" disabled={busy} onClick={() => void runSimulatedRead('REUSE')} className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] font-bold text-amber-800 disabled:opacity-50">Simular reuso</button>
            </div>
          </div>}
          {authenticated && <>
            <label className="block text-xs font-bold text-slate-700">Nome do comprador / restaurante
              <input value={buyer} onChange={(event) => setBuyer(event.target.value)} className="input mt-2" placeholder="Ex.: Restaurante Maré Alta" />
            </label>
            <button type="button" disabled={busy || !buyer.trim()} onClick={() => void confirmDelivery()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
              <LockKeyhole size={17} /> Confirmar Recebimento e Encerrar Lote
            </button>
          </>}
        </div>}
      </Modal>}
    </div>
  )
}

function ReplayMessage({ deliveredAt }: { deliveredAt: string | null }) {
  return <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
    <div className="flex items-center gap-2 text-sm font-extrabold"><PackageCheck size={18} /> ALREADY_DELIVERED · Reuso detectado</div>
    <p className="mt-2 text-xs leading-5">Alerta de Reuso: este Passaporte Digital já teve recebimento confirmado{deliveredAt ? ` em ${formatDate(deliveredAt)}` : ''}.</p>
  </div>
}

function ProducerRatingCard({ rating, onSave }: { rating?: ProducerRating; onSave: (stars: number) => void }) {
  const [selected, setSelected] = useState(rating?.stars ?? 0)
  useEffect(() => setSelected(rating?.stars ?? 0), [rating])

  if (rating) {
    return <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-left">
      <p className="text-sm font-extrabold text-navy">Avaliação enviada</p>
      <div className="mt-2 flex items-center gap-1" aria-label={`${rating.stars} de 5 estrelas`}>
        {Array.from({ length: 5 }, (_, index) => <Star key={index} size={19} className={index < rating.stars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}
        <b className="ml-1 text-sm text-navy">{rating.stars}/5</b>
      </div>
      <p className="mt-2 text-[10px] text-slate-500">Registrada por {rating.ratedBy} · {formatDate(rating.ratedAt)}</p>
    </div>
  }

  return <div className="rounded-xl border border-slate-200 bg-white p-4 text-left">
    <p className="text-sm font-extrabold text-navy">Avalie o pescador ou produtor</p>
    <p className="mt-1 text-xs text-slate-500">Como foi a experiência com este lote?</p>
    <div className="mt-3 flex items-center gap-1" role="group" aria-label="Escolha uma avaliação de uma a cinco estrelas">
      {Array.from({ length: 5 }, (_, index) => {
        const stars = index + 1
        return <button
          key={stars}
          type="button"
          onClick={() => setSelected(stars)}
          aria-label={`${stars} ${stars === 1 ? 'estrela' : 'estrelas'}`}
          aria-pressed={selected === stars}
          className="rounded p-1 text-amber-400 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-400"
        ><Star size={27} className={selected >= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} /></button>
      })}
    </div>
    <button
      type="button"
      disabled={!selected}
      onClick={() => onSave(selected)}
      className="mt-3 min-h-10 rounded-lg bg-navy px-4 text-xs font-bold text-white hover:bg-aqua disabled:cursor-not-allowed disabled:opacity-40"
    >Enviar avaliação</button>
  </div>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div role="dialog" aria-modal="true" aria-labelledby="nfc-dialog-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between"><h2 id="nfc-dialog-title" className="font-extrabold text-navy">{title}</h2><button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button></div>
      {children}
    </div>
  </div>
}

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800"><ShieldAlert className="mt-0.5 shrink-0" size={16} />{children}</div>
}

function partialUid(uid: string): string {
  return uid.length > 8 ? `••••${uid.slice(-8)}` : uid
}

function getCurrentCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  if (!navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 5000 },
    )
  })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}
