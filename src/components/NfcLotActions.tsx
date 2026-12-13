import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Check, LoaderCircle, LockKeyhole, Nfc, PackageCheck, ShieldAlert, X } from 'lucide-react'
import type { Lot } from '../data/mockData'
import {
  getNfcAvailability,
  NfcServiceError,
  readLotFromNfc,
  simulateLotRead,
  simulateLotWrite,
  writeLotToNfc,
  type NfcReadResult,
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
  const [buyer, setBuyer] = useState('')
  const [receiptDone, setReceiptDone] = useState(false)
  const [locationNote, setLocationNote] = useState('')
  const operation = useRef<AbortController | null>(null)
  const availability = getNfcAvailability()
  const isVerified = Boolean(
    readResult?.payload?.id === lot.id
    && readResult.uid
    && lot.tagUid
    && readResult.uid.toUpperCase() === lot.tagUid.toUpperCase(),
  )

  useEffect(() => () => operation.current?.abort(), [])

  const openWrite = () => {
    setError('')
    setWriteOpen(true)
  }

  const openDelivery = () => {
    setError('')
    setReadResult(null)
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
        ? simulateLotWrite(lot)
        : await writeLotToNfc(lot, controller.signal)
      onUpdateLot({
        ...lot,
        tagUid: result.uid,
        status: 'EM_TRANSITO',
      })
    } catch (caught) {
      if (!(caught instanceof NfcServiceError && caught.code === 'CANCELLED')) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível gravar a etiqueta NFC.')
      }
    } finally {
      operation.current = null
      setBusy(false)
    }
  }

  const runRead = async (simulated: boolean) => {
    setBusy(true)
    setError('')
    setReadResult(null)
    const controller = new AbortController()
    operation.current = controller
    try {
      const result = simulated ? simulateLotRead(lot) : await readLotFromNfc(controller.signal)
      setReadResult(result)
      if (!result.payload) {
        setError('A etiqueta foi detectada, mas não contém um registro NDEF de lote válido.')
      } else if (result.payload.id !== lot.id) {
        setError('Alerta: Etiqueta não corresponde ao lote registrado.')
      } else if (!result.uid || !lot.tagUid || result.uid.toUpperCase() !== lot.tagUid.toUpperCase()) {
        setError('Alerta: Etiqueta não corresponde ao lote registrado. O UID físico diverge ou não foi vinculado na origem.')
      }
    } catch (caught) {
      if (!(caught instanceof NfcServiceError && caught.code === 'CANCELLED')) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível ler a etiqueta NFC.')
      }
    } finally {
      operation.current = null
      setBusy(false)
    }
  }

  const confirmDelivery = async () => {
    if (!isVerified || !buyer.trim()) return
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

  return (
    <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-navy"><Nfc size={18} className="text-aqua" /> Rastreabilidade NFC</div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${lot.status === 'ENTREGUE' ? 'bg-emerald-100 text-emerald-800' : lot.status === 'EM_TRANSITO' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-700'}`}>{lot.status.replace('_', ' ')}</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {lot.tagUid ? `UID vinculado: ${lot.tagUid}` : 'Este lote ainda não tem uma etiqueta NFC vinculada.'}
        </p>
      </div>
      <button
        type="button"
        onClick={openWrite}
        disabled={lot.status !== 'COLETADO'}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-aqua disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Nfc size={17} /> Gravar na Etiqueta NFC
      </button>
      <button
        type="button"
        onClick={openDelivery}
        disabled={!lot.tagUid || lot.status === 'COLETADO'}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-aqua bg-white px-4 text-sm font-bold text-aqua hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <PackageCheck size={17} /> Ler Etiqueta NFC da Entrega
      </button>
      <p className="text-[10px] leading-4 text-slate-500 sm:col-span-2">
        {availability.message} A verificação pelo UID identifica a etiqueta, mas não é uma assinatura criptográfica contra clonagem.
      </p>

      {writeOpen && <Modal title="Gravar etiqueta NFC" onClose={() => { operation.current?.abort(); setWriteOpen(false) }}>
        <div className="space-y-4">
          <div className="rounded-xl bg-teal-50 p-4 text-center">
            <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full bg-white text-aqua"><Nfc size={25} /></div>
            <p className="text-sm font-bold text-navy">Aproxime o celular da etiqueta adesiva na caixa...</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">Mantenha a etiqueta próxima até a confirmação. Serão gravados o link do lote e os dados compactos de origem.</p>
          </div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {lot.status === 'EM_TRANSITO' && lot.tagUid && <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800"><Check size={15} className="mr-1 inline" /> Etiqueta vinculada · UID {lot.tagUid}</div>}
          <button type="button" disabled={busy} onClick={() => void runWrite(false)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-aqua px-4 text-sm font-bold text-white disabled:opacity-50">
            {busy ? <><LoaderCircle className="animate-spin" size={17} /> Aguardando etiqueta...</> : <><Nfc size={17} /> Iniciar gravação NFC</>}
          </button>
          {busy && <button type="button" onClick={() => operation.current?.abort()} className="w-full text-xs font-semibold text-slate-500 underline">Cancelar leitura</button>}
          <button type="button" disabled={busy} onClick={() => void runWrite(true)} className="mx-auto block text-[11px] font-semibold text-slate-400 underline decoration-dotted underline-offset-2 disabled:opacity-50">
            Simular gravação (emulador / bancada)
          </button>
        </div>
      </Modal>}

      {deliveryOpen && <Modal title="Validar entrega" onClose={() => { operation.current?.abort(); setDeliveryOpen(false) }}>
        {receiptDone ? <div className="space-y-4 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Check size={28} /></span>
          <h3 className="text-lg font-extrabold text-emerald-800">Comprovante digital concluído</h3>
          <div className="rounded-xl bg-slate-50 p-4 text-left text-xs leading-6 text-slate-700">
            <p><b>Lote:</b> {lot.id} · {lot.species}</p>
            <p><b>Recebido por:</b> {lot.confirmadoPor}</p>
            <p><b>Data/hora:</b> {lot.timestampEntrega ? formatDate(lot.timestampEntrega) : '—'}</p>
            <p><b>UID verificado:</b> {lot.tagUid}</p>
            <p>{locationNote}</p>
          </div>
          <button type="button" onClick={() => setDeliveryOpen(false)} className="min-h-11 w-full rounded-xl bg-navy font-bold text-white">Concluir</button>
        </div> : <div className="space-y-4">
          {lot.status === 'ENTREGUE' ? <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Esta entrega já foi confirmada{lot.confirmadoPor ? ` por ${lot.confirmadoPor}` : ''}.</div> : <>
            <div className="rounded-xl bg-canvas p-3 text-xs leading-5 text-slate-600">
              Aproxime o celular da etiqueta para comparar o NDEF e o UID físico com o cadastro de origem.
              <span className="mt-1 block font-semibold text-navy">{availability.message}</span>
            </div>
            {error && <ErrorMessage>{error}</ErrorMessage>}
            {readResult && isVerified && <div className={`rounded-xl border p-4 ${readResult.simulated ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
              <div className={`flex items-center gap-2 text-sm font-extrabold ${readResult.simulated ? 'text-amber-800' : 'text-emerald-800'}`}>
                <BadgeCheck size={19} /> {readResult.simulated ? 'Simulação NFC — Vínculo demonstrado' : 'Selo NFC Autêntico — Origem Verificada'}
              </div>
              <p className={`mt-1 text-xs ${readResult.simulated ? 'text-amber-800' : 'text-emerald-800'}`}>{lot.species} · {lot.producer}</p>
              <p className={`text-xs ${readResult.simulated ? 'text-amber-800' : 'text-emerald-800'}`}>{lot.locationName} · {formatDate(lot.timestampOrigem)}</p>
              <p className={`mt-1 text-xs ${readResult.simulated ? 'text-amber-800' : 'text-emerald-800'}`}>Água: {lot.waterStatus} · conservação: {lot.temperature}</p>
              <p className={`mt-1 text-[10px] ${readResult.simulated ? 'text-amber-700' : 'text-emerald-700'}`}>UID: {readResult.uid}</p>
              {readResult.simulated && <p className="mt-2 text-[10px] font-semibold text-amber-800">Demonstração: nenhuma etiqueta física foi lida.</p>}
            </div>}
            <button type="button" disabled={busy} onClick={() => void runRead(false)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-aqua px-4 text-sm font-bold text-white disabled:opacity-50">
              {busy ? <><LoaderCircle className="animate-spin" size={17} /> Lendo etiqueta...</> : <><Nfc size={17} /> Ler etiqueta NFC agora</>}
            </button>
            {busy && <button type="button" onClick={() => operation.current?.abort()} className="w-full text-xs font-semibold text-slate-500 underline">Cancelar leitura</button>}
            <button type="button" disabled={busy} onClick={() => void runRead(true)} className="mx-auto block text-[11px] font-semibold text-slate-400 underline decoration-dotted underline-offset-2 disabled:opacity-50">
              Simular leitura (bancada)
            </button>
            {isVerified && <>
              <label className="block text-xs font-bold text-slate-700">Nome do comprador / restaurante
                <input value={buyer} onChange={(event) => setBuyer(event.target.value)} className="input mt-2" placeholder="Ex.: Restaurante Maré Alta" />
              </label>
              <button type="button" disabled={busy || !buyer.trim()} onClick={() => void confirmDelivery()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
                <LockKeyhole size={17} /> Confirmar Entrega
              </button>
            </>}
          </>}
        </div>}
      </Modal>}
    </div>
  )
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
