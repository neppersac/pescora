import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  Anchor, ArrowDown, ArrowRight, BadgeCheck, BarChart3, Check, CircleDollarSign,
  Fish, FishSymbol, Leaf, MapPin, Menu, PackageCheck, Plus, QrCode, Share2, ShieldCheck,
  ShoppingBasket, Thermometer, Truck, Waves, X,
} from 'lucide-react'
import { environmentalData, initialLots, surveyData, type Lot } from './data/mockData'
import NfcLotActions from './components/NfcLotActions'
import ProducerReputationBadge from './components/ProducerReputationBadge'
import CompletedOrders from './components/CompletedOrders'
import { getProducerId, hasLoteBeenReviewed, submitLoteReview } from './services/reviewService'

const STORAGE_KEY = 'sua-mesa-lots-v1'
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
type LotSnapshot = Omit<Lot, 'tagUid' | 'tagSignature' | 'tagPassportUri' | 'status' | 'timestampOrigem' | 'timestampEntrega' | 'confirmadoPor' | 'deliveryCoordinates' | 'modalidadeTransporte' | 'condicaoTransporte' | 'custoFreteIncluso'>
  & Partial<Pick<Lot, 'tagUid' | 'tagSignature' | 'tagPassportUri' | 'status' | 'timestampOrigem' | 'timestampEntrega' | 'confirmadoPor' | 'deliveryCoordinates' | 'modalidadeTransporte' | 'condicaoTransporte' | 'custoFreteIncluso'>>

function readLots(): Lot[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return initialLots
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) throw new TypeError('O armazenamento de lotes não contém uma lista.')
    const validLots = parsed.filter(isLotSnapshot).map(normalizeLot)
    if (validLots.length !== parsed.length) console.warn('Alguns lotes locais inválidos foram ignorados.')
    const knownIds = new Set(initialLots.map((lot) => lot.id))
    return [...initialLots, ...validLots.filter((lot) => !knownIds.has(lot.id))]
  } catch (error) {
    console.error('Não foi possível ler os lotes salvos; os dados de demonstração serão usados.', error)
    return initialLots
  }
}

function makeHash(id: string) {
  const seed = `${id}-${Date.now()}-${Math.random()}`
  return `sha256:${Array.from({ length: 64 }, (_, index) =>
    ((seed.charCodeAt(index % seed.length) + index * 7) % 16).toString(16),
  ).join('')}`
}

function App() {
  const [lots, setLots] = useState<Lot[]>(readLots)
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lots))
  }, [lots])

  useEffect(() => {
    for (const lot of lots) {
      if (lot.status !== 'ENTREGUE' || !lot.producerRating || hasLoteBeenReviewed(lot.id)) continue
      try {
        submitLoteReview({
          id: `legacy-${lot.id}`,
          loteId: lot.id,
          produtorId: getProducerId(lot.producer),
          produtorNome: lot.producer,
          coloniaOuArea: `${lot.colony} · ${lot.locationName}`,
          especie: lot.species,
          compradorNome: lot.producerRating.ratedBy,
          notaGeral: lot.producerRating.stars,
          notaFrescor: lot.producerRating.stars,
          notaPontualidade: lot.producerRating.stars,
          tagsRapidas: ['Avaliação importada'],
          comentario: 'Avaliação migrada do histórico local.',
          dataAvaliacao: lot.producerRating.ratedAt,
          entregaNfcVerificada: Boolean(lot.tagUid && lot.tagSignature && lot.tagPassportUri),
        })
      } catch (error) {
        console.error(`Não foi possível importar a avaliação antiga do lote ${lot.id}.`, error)
      }
    }
  }, [lots])

  useEffect(() => {
    const onlineHandler = () => setOnline(true)
    const offlineHandler = () => setOnline(false)
    window.addEventListener('online', onlineHandler)
    window.addEventListener('offline', offlineHandler)
    return () => {
      window.removeEventListener('online', onlineHandler)
      window.removeEventListener('offline', offlineHandler)
    }
  }, [])

  const addLot = (lot: Lot) => setLots((current) => [lot, ...current])
  const updateLot = (updatedLot: Lot) => setLots((current) => current.some((lot) => lot.id === updatedLot.id)
    ? current.map((lot) => lot.id === updatedLot.id ? updatedLot : lot)
    : [updatedLot, ...current])
  const reserveLot = (reservedLot: Lot) => setLots((current) => current.some((lot) => lot.id === reservedLot.id)
    ? current.map((lot) => lot.id === reservedLot.id ? { ...lot, reserved: true } : lot)
    : [{ ...reservedLot, reserved: true }, ...current])
  const reset = () => {
    if (window.confirm('Restaurar os lotes e pedidos iniciais e remover os novos registros desta demonstração?')) setLots(initialLots)
  }

  return (
    <div className="min-h-screen bg-canvas">
      <Header online={online} />
      <main className="mx-auto max-w-7xl px-4 pb-14 pt-6 sm:px-6 lg:px-8">
        <Routes>
          <Route path="/" element={<Home lots={lots} />} />
          <Route path="/novo-lote" element={<NewLot onCreate={addLot} />} />
          <Route path="/lote/:id" element={<PublicPassport lots={lots} onReserve={reserveLot} onUpdateLot={updateLot} />} />
          <Route path="/pedidos" element={<CompletedOrders lots={lots} />} />
          <Route path="/estatisticas" element={<Statistics lots={lots} onReset={reset} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">
        Da Água à Sua Mesa · Equipe Santa Cruz · InovaHack Rio 2026 · Niterói-RJ
      </footer>
    </div>
  )
}

function Header({ online }: { online: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const links = [
    { to: '/', label: 'Vitrine', icon: ShoppingBasket, end: true },
    { to: '/novo-lote', label: 'Cadastrar lote', icon: Plus },
    { to: '/pedidos', label: 'Pedidos concluídos', icon: PackageCheck },
    { to: '/estatisticas', label: 'Impacto & pesquisa', icon: BarChart3 },
  ]
  return (
    <header className="bg-navy text-white shadow-lg">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <span className="grid h-14 w-24 shrink-0 place-items-center rounded-xl bg-white p-1.5">
            <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="h-full w-full object-contain" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold tracking-tight sm:text-lg">Da Água à Sua Mesa</span>
            <span className="block truncate text-[11px] text-slate-300">Equipe Santa Cruz · Niterói-RJ</span>
          </span>
        </Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) =>
              `flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`
            }><Icon size={17} />{label}</NavLink>
          ))}
          <span className="ml-3 flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs">
            <i className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-300'}`} />
            {online ? 'Pronto para desembarque' : 'Offline · dados locais'}
          </span>
        </div>
        <button className="rounded-lg p-2 text-white md:hidden" aria-label="Abrir navegação" onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
      </div>
      {menuOpen && <div className="border-t border-white/10 px-4 py-2 md:hidden">
        {links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold hover:bg-white/10"><Icon size={18} />{label}</NavLink>)}
      </div>}
      <div className="border-t border-white/10 bg-white/[0.04] px-4 py-2 text-center text-[11px] font-medium tracking-wide text-slate-300 sm:text-xs">
        PASSAPORTE DIGITAL DE PROCEDÊNCIA DO PESCADO <span className="mx-2 text-sun">•</span> INOVAHACK RIO 2026
      </div>
    </header>
  )
}

function PageTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div><p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-aqua">{eyebrow}</p><h1 className="text-3xl font-black tracking-tight text-navy sm:text-4xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{description}</p></div>
    {action}
  </div>
}

function Home({ lots }: { lots: Lot[] }) {
  const [territory, setTerritory] = useState('Todos')
  const [transport, setTransport] = useState<'Todos' | Lot['modalidadeTransporte']>('Todos')
  const filtered = lots.filter((lot) => lot.status !== 'ENTREGUE'
    && (territory === 'Todos' || (territory === 'Baía de Guanabara - Z-8' ? lot.colony.startsWith('Z-8') : lot.colony.startsWith('Z-7')))
    && (transport === 'Todos' || lot.modalidadeTransporte === transport))
  return <section>
    <div className="mb-8 overflow-hidden rounded-3xl bg-navy px-6 py-8 text-white sm:px-10 sm:py-11">
      <div className="grid items-center gap-7 md:grid-cols-[1.4fr_.6fr]">
        <div>
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-aqua/20 px-3 py-1.5 text-xs font-bold text-teal-100"><BadgeCheck size={15} /> ORIGEM DOCUMENTADA, DO MAR À MESA</span>
          <h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-5xl">Pescado local.<br /><span className="text-sun">Origem que você conhece.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">Conectamos pescadores e maricultores de Niterói a quem valoriza procedência, frescor e comércio justo.</p>
          <Link to="/novo-lote" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-aqua px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:bg-teal-600">Cadastrar novo lote <ArrowRight size={17} /></Link>
        </div>
        <div className="hidden justify-center md:flex"><div className="relative grid h-48 w-48 place-items-center rounded-full border border-white/20 bg-white/5"><Waves className="absolute h-36 w-36 text-white/10" /><Fish className="relative h-20 w-20 text-sun" /><span className="absolute -bottom-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-navy shadow">Niterói, RJ</span></div></div>
      </div>
    </div>
    <PageTitle eyebrow="Vitrine B2B · atualizado agora" title="Lotes rastreáveis" description="Pescado fresco disponível para restaurantes, peixarias e quem compra direto de quem pesca." action={<Link to="/estatisticas" className="inline-flex items-center gap-2 text-sm font-bold text-aqua">Conheça nosso impacto <ArrowRight size={16} /></Link>} />
    <div className="mb-5 flex flex-wrap gap-2">
      {['Todos', 'Baía de Guanabara - Z-8', 'Região Oceânica - Z-7'].map((option) => <button key={option} onClick={() => setTerritory(option)} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${territory === option ? 'border-navy bg-navy text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-aqua'}`}>{option}</button>)}
    </div>
    <div className="mb-5 flex flex-wrap gap-2" aria-label="Filtrar por logística de entrega">
      {([
        ['Todos', 'Todos'],
        ['PROPRIO', 'Transporte Próprio'],
        ['TERCEIROS', 'Sem transporte próprio'],
      ] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setTransport(value)} aria-pressed={transport === value} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${transport === value ? 'border-aqua bg-teal-50 text-aqua' : 'border-slate-200 bg-white text-slate-600 hover:border-aqua'}`}>{label}</button>)}
    </div>
    {filtered.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.map((lot) => <LotCard key={lot.id} lot={lot} />)}
    </div> : <EmptyState title="Nenhum lote neste território" text="Experimente outra região ou cadastre um novo lote." />}
    <div className="mt-8 grid gap-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 sm:grid-cols-3">
      <MiniStat icon={<ShieldCheck />} title="Rastreabilidade" text="Cada lote tem uma Tag NFC de Rastreabilidade e QR Code próprios." />
      <MiniStat icon={<Leaf />} title="Origem local" text="Colônias Z-7 Itaipu e Z-8 Jurujuba." />
      <MiniStat icon={<CircleDollarSign />} title="Comércio justo" text="Preço direto e transparente para produtores." />
    </div>
  </section>
}

function LotCard({ lot }: { lot: Lot }) {
  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
    <div className="flex items-center justify-between bg-gradient-to-r from-navy to-[#153b62] px-5 py-4 text-white">
      <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide"><Fish size={16} className="text-sun" /> {lot.id}</span>
      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${lot.reserved ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{lot.reserved ? 'Reservado' : 'Disponível'}</span>
    </div>
    <div className="p-5">
      <h2 className="text-xl font-extrabold text-navy">{lot.species}{lot.scientificName && <span className="ml-1 text-sm font-medium italic text-slate-500">({lot.scientificName})</span>}</h2>
      <p className="mt-1 text-sm font-semibold text-slate-700">{lot.producer}</p>
      <ProducerReputationBadge produtorId={getProducerId(lot.producer)} especie={lot.species} tagNfcAtiva={Boolean(lot.tagPassportUri)} />
      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><Anchor size={13} /> Colônia {lot.colony}</p>
      <LogisticsBadge lot={lot} />
      <div className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-canvas p-3">
        <div><span className="block text-[10px] font-bold uppercase text-slate-500">Disponível</span><strong className="text-lg text-navy">{lot.weight} kg</strong></div>
        <div><span className="block text-[10px] font-bold uppercase text-slate-500">Desembarque</span><strong className="text-sm text-navy">{formatTime(lot.landedAt)}</strong></div>
        <div className="col-span-2 flex items-center gap-2 text-xs font-semibold text-emerald-700"><Waves size={14} /> Água: {lot.waterStatus}</div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div><span className="block text-[10px] font-bold uppercase text-slate-500">Preço direto / kg</span><strong className="text-xl font-black text-aqua">{currency.format(lot.price)}</strong><span className="ml-2 text-xs text-slate-400 line-through">{currency.format(lot.marketPrice)} atravessador</span></div>
        <Link to={`/lote/${encodeURIComponent(lot.id)}`} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-navy px-3 py-2.5 text-xs font-bold text-white hover:bg-aqua"><QrCode size={16} /> Ver Passaporte Digital</Link>
      </div>
    </div>
  </article>
}

function LogisticsBadge({ lot }: { lot: Lot }) {
  const ownTransport = lot.modalidadeTransporte === 'PROPRIO'
  return <div className={`mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${ownTransport ? 'bg-teal-50 text-teal-800' : 'bg-amber-50 text-amber-800'}`}>
    <Truck size={13} className="shrink-0" />
    <span>{ownTransport
      ? lot.custoFreteIncluso ? 'Transporte Próprio • Frete incluso' : 'Transporte Próprio • Frete a combinar'
      : 'Sem transporte próprio • Frete parceiro/retirada'}
      {lot.condicaoTransporte && <small className="block truncate font-medium">{lot.condicaoTransporte}</small>}
    </span>
  </div>
}

function NewLot({ onCreate }: { onCreate: (lot: Lot) => void }) {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [gpsMessage, setGpsMessage] = useState('')
  const [coords, setCoords] = useState({ latitude: -22.9317, longitude: -43.1165 })
  const [form, setForm] = useState({
    producer: '', colony: 'Z-8 Jurujuba' as Lot['colony'], species: '', weight: '', price: '',
    conservation: 'Gelo em escamas', temperature: '2°C',
    modalidadeTransporte: 'PROPRIO' as Lot['modalidadeTransporte'], condicaoTransporte: '', custoFreteIncluso: false,
  })
  const setField = (key: 'producer' | 'colony' | 'species' | 'weight' | 'price' | 'conservation' | 'temperature' | 'condicaoTransporte', value: string) => setForm((current) => ({ ...current, [key]: value }))
  const captureGps = () => {
    const fallback = form.colony === 'Z-7 Itaipu' ? { latitude: -22.9711, longitude: -43.0464 } : { latitude: -22.9317, longitude: -43.1165 }
    setCoords(fallback)
    if (!navigator.geolocation) { setGpsMessage('GPS indisponível neste dispositivo. Usando ponto de referência da colônia.'); return }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude })
        setGpsMessage('Localização GPS capturada com sucesso.')
      },
      () => setGpsMessage('Permissão indisponível. Usando coordenadas de referência da colônia.'),
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const id = `NIT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`
    const isItaipu = form.colony === 'Z-7 Itaipu'
    const lot: Lot = {
      id, species: form.species.trim(), weight: Number(form.weight), producer: form.producer.trim(), colony: form.colony,
      locationName: isItaipu ? 'Praia de Itaipu / Região Oceânica' : 'Enseada de Jurujuba',
      ...coords, waterStatus: isItaipu ? 'Excelente / Mar Aberto' : 'Monitoramento OK',
      conservation: form.conservation, temperature: form.temperature, price: Number(form.price),
      marketPrice: Number(form.price) * 0.78, landedAt: new Date().toISOString(), reserved: false, hash: makeHash(id),
      modalidadeTransporte: form.modalidadeTransporte,
      condicaoTransporte: form.condicaoTransporte || undefined,
      custoFreteIncluso: form.custoFreteIncluso,
      tagUid: null, tagSignature: null, tagPassportUri: null,
      status: 'COLETADO', timestampOrigem: new Date().toISOString(),
      timestampEntrega: null, confirmadoPor: null,
    }
    onCreate(lot)
    navigate(`/lote/${encodeURIComponent(id)}`)
  }
  return <section className="mx-auto max-w-3xl">
    <PageTitle eyebrow="Registro rápido · offline-first" title="Novo lote de pescado" description="Registre os dados essenciais no desembarque. O Passaporte Digital fica salvo neste dispositivo e pode ser consultado pelo QR Code." />
    <div className="mb-5 flex items-center gap-2">
      {[1, 2, 3].map((number) => <div key={number} className="flex flex-1 items-center gap-2"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold ${step >= number ? 'bg-aqua text-white' : 'bg-slate-200 text-slate-500'}`}>{step > number ? <Check size={17} /> : number}</span><span className={`hidden text-xs font-bold sm:block ${step >= number ? 'text-navy' : 'text-slate-400'}`}>{['Produtor', 'Pescado', 'Localização'][number - 1]}</span>{number < 3 && <span className="h-px flex-1 bg-slate-200" />}</div>)}
    </div>
    <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      {step === 1 && <div className="space-y-5">
        <h2 className="text-xl font-extrabold text-navy">Quem está desembarcando?</h2>
        <Field label="Nome do pescador ou associação"><input required minLength={2} value={form.producer} onChange={(e) => setField('producer', e.target.value)} placeholder="Ex.: Associação de Maricultores..." className="input" /></Field>
        <Field label="Colônia de pesca"><select value={form.colony} onChange={(e) => setField('colony', e.target.value)} className="input"><option>Z-8 Jurujuba</option><option>Z-7 Itaipu</option></select></Field>
      </div>}
      {step === 2 && <div className="space-y-5">
        <h2 className="text-xl font-extrabold text-navy">O que veio do mar?</h2>
        <Field label="Espécie"><input required value={form.species} onChange={(e) => setField('species', e.target.value)} placeholder="Ex.: Robalo-flecha, Mexilhão..." className="input" list="species-options" /><datalist id="species-options"><option>Mexilhão-marrom</option><option>Robalo-flecha</option><option>Camarão-rosa</option><option>Corvina fresca</option></datalist></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Quantidade (kg)"><input required min="0.1" step="0.1" type="number" value={form.weight} onChange={(e) => setField('weight', e.target.value)} placeholder="Ex.: 25" className="input" /></Field><Field label="Preço direto / kg (R$)"><input required min="0.01" step="0.01" type="number" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="Ex.: 28,00" className="input" /></Field></div>
        <Field label="Conservação"><select value={form.conservation} onChange={(e) => setField('conservation', e.target.value)} className="input"><option>Gelo em escamas</option><option>Caixa térmica</option><option>Resfriado</option><option>Gelo triturado imediato pós-captura</option></select></Field>
        <Field label="Temperatura de conservação"><input value={form.temperature} onChange={(e) => setField('temperature', e.target.value)} className="input" /></Field>
        <fieldset className="space-y-3">
          <legend className="text-sm font-extrabold text-navy">Logística de Entrega</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ['PROPRIO', 'Transporte Próprio', 'Realizo a entrega com veículo ou embarcação própria'],
              ['TERCEIROS', 'Transporte de Terceiros', 'Envio via frete parceiro, cooperativa ou transportador'],
            ] as const).map(([value, title, description]) => <button key={value} type="button" aria-pressed={form.modalidadeTransporte === value} onClick={() => setForm((current) => ({ ...current, modalidadeTransporte: value, condicaoTransporte: '' }))} className={`min-h-24 rounded-2xl border-2 p-4 text-left transition ${form.modalidadeTransporte === value ? 'border-aqua bg-teal-50' : 'border-slate-200 bg-white hover:border-aqua/50'}`}>
              <span className="flex items-center gap-2 text-sm font-extrabold text-navy"><Truck size={17} className="text-aqua" />{title}</span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">{description}</span>
            </button>)}
          </div>
          <div className="flex flex-wrap gap-2">
            {(form.modalidadeTransporte === 'PROPRIO'
              ? ['Caixa térmica com gelo', 'Utilitário refrigerado', 'Entrega direta em Niterói']
              : ['Frete refrigerado parceiro', 'Transporte da colônia/cooperativa', 'Retirada ou frete a combinar']
            ).map((condition) => <button key={condition} type="button" aria-pressed={form.condicaoTransporte === condition} onClick={() => setField('condicaoTransporte', form.condicaoTransporte === condition ? '' : condition)} className={`min-h-10 rounded-full border px-3 py-2 text-[11px] font-bold transition ${form.condicaoTransporte === condition ? 'border-aqua bg-aqua text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-aqua'}`}>{condition}</button>)}
          </div>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-canvas px-4 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={form.custoFreteIncluso} onChange={(event) => setForm((current) => ({ ...current, custoFreteIncluso: event.target.checked }))} className="h-5 w-5 accent-teal-600" />
            Frete já incluso no preço/kg
          </label>
        </fieldset>
      </div>}
      {step === 3 && <div className="space-y-5">
        <h2 className="text-xl font-extrabold text-navy">Onde foi capturado?</h2>
        <div className="rounded-2xl bg-canvas p-4"><p className="text-sm font-bold text-navy">Coordenadas da captura</p><p className="mt-1 font-mono text-sm text-slate-600">{coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}</p><p className="mt-2 text-xs text-slate-500">{gpsMessage || 'Capture o GPS ou use as coordenadas de referência da colônia.'}</p></div>
        <button type="button" onClick={captureGps} className="flex min-h-14 w-full items-center justify-center gap-3 rounded-xl border-2 border-aqua bg-teal-50 px-4 text-sm font-extrabold text-aqua hover:bg-teal-100"><MapPin size={20} /> Capturar Localização GPS Atual</button>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900"><div className="flex items-center gap-2 font-bold"><PackageCheck size={18} /> Pronto para desembarque</div><p className="mt-1 text-xs">Seu registro será salvo localmente. O Passaporte Digital e QR Code são gerados no dispositivo.</p></div>
      </div>}
      <div className="mt-8 flex gap-3">
        {step > 1 && <button type="button" onClick={() => setStep((current) => current - 1)} className="min-h-12 flex-1 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-600">Voltar</button>}
        {step < 3 ? <button type="button" onClick={() => setStep((current) => current + 1)} disabled={step === 1 ? form.producer.trim().length < 2 : !form.species || !form.weight || !form.price} className="min-h-12 flex-1 rounded-xl bg-navy px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Continuar <ArrowRight size={16} className="ml-1 inline" /></button> : <button type="submit" className="min-h-12 flex-1 rounded-xl bg-aqua px-4 text-sm font-extrabold text-white shadow-md hover:bg-teal-600"><QrCode size={17} className="mr-2 inline" /> Criar Passaporte Digital</button>}
      </div>
    </form>
  </section>
}

function PublicPassport({ lots, onReserve, onUpdateLot }: { lots: Lot[]; onReserve: (lot: Lot) => void; onUpdateLot: (lot: Lot) => void }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const snapshot = parsePassportSnapshot(window.location.search)
  const lot = lots.find((item) => item.id === decodeURIComponent(id)) ?? snapshot
  const [notice, setNotice] = useState('')
  const [contactOpen, setContactOpen] = useState(false)
  const [interested, setInterested] = useState(false)
  if (!lot) return <NotFound />
  const link = `${window.location.origin}${window.location.pathname}#/lote/${encodeURIComponent(lot.id)}?data=${encodeURIComponent(JSON.stringify(lot))}`
  const share = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setNotice('Link do Passaporte Digital copiado.')
    } catch (error) {
      console.error('Falha ao copiar o link do Passaporte Digital:', error)
      setNotice('Não foi possível copiar automaticamente. Copie o endereço do navegador.')
    }
  }
  const submitInterest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onReserve(lot)
    setInterested(true)
    setContactOpen(false)
  }
  return <section className="mx-auto max-w-5xl">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 no-print">
      <Link to="/" className="text-sm font-bold text-aqua">← Voltar à vitrine</Link>
      <label className="flex items-center gap-2 text-xs font-bold text-slate-500">Lote
        <select value={lot.id} onChange={(e) => navigate(`/lote/${encodeURIComponent(e.target.value)}`)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-navy">{(snapshot && !lots.some((item) => item.id === snapshot.id) ? [snapshot, ...lots] : lots).map((item) => <option key={item.id} value={item.id}>{item.id} · {item.species}</option>)}</select>
      </label>
    </div>
    <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[1fr_300px]">
      <div className="p-5 sm:p-8">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-2 text-[11px] font-extrabold tracking-wider text-emerald-800"><ShieldCheck size={16} /> ORIGEM DOCUMENTADA &amp; VERIFICADA</div>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-slate-400">Passaporte Digital de Rastreabilidade</p><h1 className="mt-1 text-3xl font-black text-navy">{lot.species}</h1>{lot.scientificName && <p className="mt-1 italic text-slate-500">{lot.scientificName}</p>}</div><span className="rounded-xl bg-navy px-3 py-2 font-mono text-xs font-bold text-white">{lot.id}</span></div>
        <p className="mt-5 text-lg font-bold text-navy">{lot.producer}</p>
        <ProducerReputationBadge produtorId={getProducerId(lot.producer)} especie={lot.species} tagNfcAtiva={Boolean(lot.tagPassportUri)} />
        <p className="mt-1 text-sm text-slate-500">Colônia {lot.colony} · {lot.locationName}</p>
        <div className="my-6 grid gap-3 sm:grid-cols-2">
          <DataTile icon={<PackageCheck />} label="Peso do lote" value={`${lot.weight} kg`} />
          <DataTile icon={<Thermometer />} label="Cadeia de frio" value={`${lot.conservation} · ${lot.temperature}`} />
          <DataTile icon={<Anchor />} label="Desembarque" value={formatDate(lot.landedAt)} />
          <DataTile icon={<Waves />} label="Qualidade da água" value={lot.waterStatus} />
          <DataTile icon={<Truck />} label="Logística de entrega" value={`${lot.modalidadeTransporte === 'PROPRIO' ? 'Transporte Próprio' : 'Transporte de Terceiros'}${lot.condicaoTransporte ? ` · ${lot.condicaoTransporte}` : ''}${lot.custoFreteIncluso ? ' · Frete incluso no preço/kg' : ''}`} />
        </div>
        <div className="mb-6 rounded-2xl border border-teal-100 bg-teal-50 p-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-navy"><Leaf size={17} className="text-aqua" /> Monitoramento ambiental · dados demonstrativos</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3"><div><span className="block text-slate-500">Temp. da água</span><b>{environmentalData.waterTemperature}</b></div><div><span className="block text-slate-500">Salinidade</span><b>{environmentalData.salinity}</b></div><div className="col-span-2 sm:col-span-1"><span className="block text-slate-500">Status sanitário</span><b className="text-emerald-700">{environmentalData.sanitaryStatus}</b></div></div>
          <p className="mt-3 text-[10px] leading-4 text-slate-500">{environmentalData.note}</p>
        </div>
        <NfcLotActions lot={lot} onUpdateLot={onUpdateLot} />
        <div className="map-grid relative flex min-h-44 items-center justify-center overflow-hidden rounded-2xl border border-teal-100 p-5">
          <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-cyan-100/70" />
          <div className="relative rounded-xl border border-white bg-white/95 p-3 text-center shadow-lg"><MapPin className="mx-auto mb-1 text-red-500" size={24} /><b className="block text-xs text-navy">{lot.locationName}</b><span className="font-mono text-[10px] text-slate-500">{lot.latitude.toFixed(4)}, {lot.longitude.toFixed(4)}</span><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${lot.latitude}&mlon=${lot.longitude}#map=14/${lot.latitude}/${lot.longitude}`} className="mt-2 block text-[10px] font-bold text-aqua">Abrir mapa ↗</a></div>
        </div>
        <div className="mt-4 rounded-xl bg-slate-50 p-3"><span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Hash de integridade · demonstrativo</span><p className="mt-1 break-all font-mono text-[10px] leading-4 text-slate-600">{lot.hash}</p></div>
      </div>
      <aside className="flex flex-col items-center justify-center border-t border-slate-100 bg-canvas p-6 text-center lg:border-l lg:border-t-0">
        <div className="rounded-2xl bg-white p-4 shadow-sm"><QRCodeSVG value={link} size={240} level="H" includeMargin /></div>
        <p className="mt-4 text-sm font-extrabold text-navy">Escaneie para verificar</p><p className="mt-1 text-xs leading-5 text-slate-500">QR Code para abrir esta página pública do lote.</p>
        <button onClick={share} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-navy hover:border-aqua"><Share2 size={15} /> Copiar / compartilhar link</button>
        {notice && <span className="mt-2 text-xs text-aqua">{notice}</span>}
        <button onClick={() => setContactOpen(true)} disabled={lot.reserved || interested} className="mt-3 min-h-12 w-full rounded-xl bg-aqua px-3 text-xs font-extrabold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:bg-emerald-600">{lot.reserved || interested ? 'Interesse registrado' : 'Tenho Interesse neste Lote'}</button>
        <span className="mt-2 text-[10px] text-slate-400">Contato direto B2B · sem atravessador</span>
      </aside>
    </div>
    {contactOpen && <Modal title="Solicitar contato sobre o lote" onClose={() => setContactOpen(false)}><form onSubmit={submitInterest} className="space-y-4"><p className="text-sm text-slate-600">Seu interesse em <b>{lot.species} · {lot.id}</b> será registrado nesta demonstração.</p><Field label="Restaurante / peixaria"><input required className="input" placeholder="Nome do estabelecimento" /></Field><Field label="Contato (e-mail ou telefone)"><input required className="input" placeholder="Como o produtor pode retornar?" /></Field><button className="min-h-12 w-full rounded-xl bg-aqua font-bold text-white">Registrar interesse</button></form></Modal>}
  </section>
}

function Statistics({ lots, onReset }: { lots: Lot[]; onReset: () => void }) {
  return <section>
    <PageTitle eyebrow="Painel executivo · Niterói-RJ" title="Impacto & validação" description="Indicadores simulados da operação local e dados da pesquisa piloto da Equipe Santa Cruz (n = 6)." action={<span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900"><BarChart3 size={15} /> Dados demonstrativos</span>} />
    <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi value="+28%" label="Margem média estimada" detail="direto vs. referência do atravessador" icon={<CircleDollarSign />} />
      <Kpi value="100%" label="Aceitam pagar ágio" detail="6 de 6 entrevistados · pesquisa piloto" icon={<Check />} />
      <Kpi value="83,3%" label="Origem influencia compra" detail="5 de 6 entrevistados" icon={<ShieldCheck />} />
      <Kpi value="−35%" label="Perdas por deterioração" detail="redução estimada na operação" icon={<ArrowDown />} />
    </div>
    <div className="grid gap-5 lg:grid-cols-2">
      <ChartCard title="Preço por kg · venda direta vs. referência" subtitle="Valores de demonstração dos lotes cadastrados">
        <div className="space-y-4">{lots.slice(0, 5).map((lot) => <div key={lot.id}><div className="mb-1.5 flex justify-between text-xs"><b className="text-navy">{lot.species}</b><span className="text-slate-500">{currency.format(lot.marketPrice)} → {currency.format(lot.price)}</span></div><div className="flex h-3 gap-1"><div className="rounded-full bg-slate-300" style={{ width: `${Math.min(100, lot.marketPrice / Math.max(lot.price, 1) * 100)}%` }} /><div className="rounded-full bg-aqua" style={{ width: `${Math.min(100, lot.price / Math.max(...lots.map((item) => item.price), 1) * 100)}%` }} /></div></div>)}</div>
        <div className="mt-4 flex gap-4 text-[10px] text-slate-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-300" />Média com intermediário</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-aqua" />Preço direto</span></div>
      </ChartCard>
      <ChartCard title="O que pesa na decisão de compra?" subtitle="Pesquisa piloto com consumidores (n = 6)">
        <BarChart values={surveyData.factors} />
        <p className="mt-4 rounded-lg bg-canvas p-3 text-[11px] leading-5 text-slate-500">Todos os entrevistados destacaram o frescor como fator crítico. Preço e qualidade aparecem em seguida.</p>
      </ChartCard>
      <ChartCard title="Disposição a pagar por procedência" subtitle="Ágio declarado na pesquisa de validação">
        <BarChart values={surveyData.willingness} />
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-teal-50 p-3"><span className="text-2xl font-black text-aqua">6/6</span><span className="text-xs leading-5 text-slate-600">aceitam pagar mais por pescado com origem documentada.</span></div>
      </ChartCard>
      <ChartCard title="Lotes rastreados nesta demonstração" subtitle="Base atual salva neste dispositivo">
        <div className="flex h-40 items-end justify-around border-b border-l border-slate-200 px-4">
          {[2, 3, 2, 4, Math.max(lots.length, 1)].map((count, i) => <div key={i} className="flex h-full flex-col items-center justify-end gap-2"><span className="text-xs font-bold text-navy">{count}</span><div className="w-9 rounded-t-lg bg-aqua/80" style={{ height: `${Math.max(14, (count / Math.max(lots.length, 4)) * 100)}%` }} /><span className="mb-[-22px] text-[10px] text-slate-500">S{i + 1}</span></div>)}
        </div><p className="mt-8 text-center text-[10px] text-slate-400">Evolução semanal ilustrativa · lotes totais neste navegador: {lots.length}</p>
      </ChartCard>
    </div>
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-extrabold text-navy">Resumo da pesquisa de validação (n = 6)</h2>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <SurveyLine percent="100% (6/6)" text="aceitam pagar ágio por origem documentada" />
        <SurveyLine percent="83,3% (5/6)" text="consideram origem e conservação na compra" />
        <SurveyLine percent="100% (6/6)" text="apontam frescor como fator crítico" />
        <SurveyLine percent="66,7% (4/6)" text="relataram problemas nos últimos 6 meses" />
        <SurveyLine percent="33,3% (2/6)" text="citaram má conservação com perdas diretas" />
        <SurveyLine percent="83,3% (5/6)" text="não consultam regularmente a qualidade da água" />
      </div>
      <p className="mt-4 text-[10px] leading-4 text-slate-400">Resultados informados pela equipe para esta demonstração; amostra exploratória pequena, não representa estimativa populacional.</p>
    </div>
    <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center"><p className="text-xs text-slate-500">Os novos lotes ficam armazenados localmente neste navegador.</p><button onClick={onReset} className="rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50">Resetar Dados Demo</button></div>
  </section>
}

function BarChart({ values }: { values: { label: string; value: number }[] }) {
  return <div className="space-y-4">{values.map(({ label, value }) => <div key={label}>
    <div className="mb-1.5 flex justify-between text-xs"><span className="font-bold text-slate-700">{label}</span><b className="text-navy">{value.toLocaleString('pt-BR')}%</b></div>
    <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-aqua transition-all" style={{ width: `${value}%` }} /></div>
  </div>)}</div>
}

function Kpi({ value, label, detail, icon }: { value: string; label: string; detail: string; icon: ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between"><span className="text-3xl font-black tracking-tight text-navy">{value}</span><span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-50 text-aqua">{icon}</span></div><p className="mt-3 text-sm font-extrabold text-navy">{label}</p><p className="mt-1 text-[10px] leading-4 text-slate-500">{detail}</p></div>
}
function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-extrabold text-navy">{title}</h2><p className="mb-5 mt-1 text-[11px] text-slate-500">{subtitle}</p>{children}</div>
}
function SurveyLine({ percent, text }: { percent: string; text: string }) {
  return <div className="flex gap-2 rounded-xl bg-canvas p-3"><b className="shrink-0 text-aqua">{percent}</b><span className="text-xs leading-5 text-slate-600">{text}</span></div>
}
function DataTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="flex gap-3 rounded-xl bg-canvas p-3"><span className="mt-0.5 text-aqua">{icon}</span><div><span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</span><b className="mt-1 block text-xs leading-5 text-navy">{value}</b></div></div>
}
function MiniStat({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="flex gap-3"><span className="shrink-0 text-aqua">{icon}</span><div><p className="text-xs font-extrabold text-navy">{title}</p><p className="mt-0.5 text-[10px] leading-4 text-slate-600">{text}</p></div></div>
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-2 block text-xs font-bold text-slate-700">{label}</span>{children}</label>
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"><div className="mb-4 flex items-center justify-between"><h2 className="font-extrabold text-navy">{title}</h2><button onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button></div>{children}</div></div>
}
function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><FishSymbol className="mx-auto text-aqua" size={30} /><h2 className="mt-3 font-bold text-navy">{title}</h2><p className="mt-1 text-sm text-slate-500">{text}</p></div>
}
function NotFound() {
  return <div className="py-16 text-center"><h1 className="text-2xl font-black text-navy">Lote não encontrado</h1><p className="mt-2 text-sm text-slate-500">O Passaporte Digital pode ter sido removido ou não existe neste dispositivo.</p><Link to="/" className="mt-5 inline-block rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white">Voltar à vitrine</Link></div>
}
function formatTime(date: string) {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(date))
}
function formatDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(date))
}

function parsePassportSnapshot(search: string): Lot | undefined {
  const encoded = new URLSearchParams(search).get('data')
  if (!encoded) return undefined
  try {
    const candidate: unknown = JSON.parse(encoded)
    return isLotSnapshot(candidate) ? normalizeLot(candidate) : undefined
  } catch (error) {
    console.error('Snapshot inválido no link do Passaporte Digital:', error)
    return undefined
  }
}

function isLotSnapshot(value: unknown): value is LotSnapshot {
  if (!value || typeof value !== 'object') return false
  const lot = value as Record<string, unknown>
  const requiredStrings = ['id', 'species', 'producer', 'locationName', 'waterStatus', 'conservation', 'temperature', 'landedAt', 'hash']
  return requiredStrings.every((key) => typeof lot[key] === 'string')
    && (lot.colony === 'Z-7 Itaipu' || lot.colony === 'Z-8 Jurujuba' || lot.colony === 'Z-7')
    && ['weight', 'latitude', 'longitude', 'price', 'marketPrice'].every((key) => typeof lot[key] === 'number' && Number.isFinite(lot[key]))
    && typeof lot.reserved === 'boolean'
    && (lot.scientificName === undefined || typeof lot.scientificName === 'string')
    && (lot.modalidadeTransporte === undefined || lot.modalidadeTransporte === 'PROPRIO' || lot.modalidadeTransporte === 'TERCEIROS')
    && (lot.condicaoTransporte === undefined || typeof lot.condicaoTransporte === 'string')
    && (lot.custoFreteIncluso === undefined || typeof lot.custoFreteIncluso === 'boolean')
    && (lot.tagUid === undefined || lot.tagUid === null || typeof lot.tagUid === 'string')
    && (lot.tagSignature === undefined || lot.tagSignature === null || typeof lot.tagSignature === 'string')
    && (lot.tagPassportUri === undefined || lot.tagPassportUri === null || typeof lot.tagPassportUri === 'string')
    && (lot.status === undefined || lot.status === 'COLETADO' || lot.status === 'EM_TRANSITO' || lot.status === 'ENTREGUE')
    && (lot.timestampOrigem === undefined || typeof lot.timestampOrigem === 'string')
    && (lot.timestampEntrega === undefined || lot.timestampEntrega === null || typeof lot.timestampEntrega === 'string')
    && (lot.confirmadoPor === undefined || lot.confirmadoPor === null || typeof lot.confirmadoPor === 'string')
    && (lot.deliveryCoordinates === undefined || lot.deliveryCoordinates === null || isCoordinates(lot.deliveryCoordinates))
    && (lot.entregaNfcVerificada === undefined || typeof lot.entregaNfcVerificada === 'boolean')
    && (lot.venda === undefined || isSale(lot.venda))
    && (lot.producerRating === undefined || isProducerRating(lot.producerRating))
}

function isSale(value: unknown): value is NonNullable<Lot['venda']> {
  if (!value || typeof value !== 'object') return false
  const sale = value as Record<string, unknown>
  return typeof sale.compradorNome === 'string'
    && typeof sale.valorTotal === 'number'
    && Number.isFinite(sale.valorTotal)
    && sale.valorTotal >= 0
}

function isProducerRating(value: unknown): value is NonNullable<Lot['producerRating']> {
  if (!value || typeof value !== 'object') return false
  const rating = value as Record<string, unknown>
  return typeof rating.stars === 'number' && rating.stars >= 1 && rating.stars <= 5
    && Number.isInteger(rating.stars * 10)
    && typeof rating.ratedAt === 'string'
    && typeof rating.ratedBy === 'string'
}

function isCoordinates(value: unknown): value is { latitude: number; longitude: number } {
  if (!value || typeof value !== 'object') return false
  const coordinates = value as Record<string, unknown>
  return typeof coordinates.latitude === 'number' && Number.isFinite(coordinates.latitude)
    && typeof coordinates.longitude === 'number' && Number.isFinite(coordinates.longitude)
}

function normalizeLot(lot: LotSnapshot): Lot {
  return {
    ...lot,
    modalidadeTransporte: lot.modalidadeTransporte ?? 'PROPRIO',
    tagUid: lot.tagUid ?? null,
    tagSignature: lot.tagSignature ?? null,
    tagPassportUri: lot.tagPassportUri ?? null,
    status: lot.status ?? 'COLETADO',
    timestampOrigem: lot.timestampOrigem ?? lot.landedAt,
    timestampEntrega: lot.timestampEntrega ?? null,
    confirmadoPor: lot.confirmadoPor ?? null,
    deliveryCoordinates: lot.deliveryCoordinates ?? null,
  }
}

export default App
