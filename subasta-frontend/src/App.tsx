import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Activity, ArrowRight, Bell, CarFront, Check, ChevronRight, Clock3, Download as DownloadIcon, ExternalLink, FileCheck2, FileText, Gavel, LayoutDashboard, LogOut, Menu, Minus, Plus, Search, ShieldCheck, UploadCloud, Users, WalletCards, X } from 'lucide-react'
import { authorizedFetch, download, getSession, request, setSession, type ApiError, type Session, HttpError } from './api/client'
import { Badge, Button, Card, Field, Input, PageTitle } from './components/ui'
import { clabeError, distributeOtpPaste, fieldFromOnboardingError, isValidClabe, isValidCurp, isValidRfc, type OnboardingField } from './auth'
import { filterReviewApplications } from './reviewFilters'

type Page<T> = { entities: T[]; pageNumber: number; pageSize: number; total: number }
type Lot = { id: string; auctionId: string; unitId: string; status: string; startingPrice: number; minimumIncrement: number; closesAt: string; currentBid: number | null; photos?: {slot:string;url:string|null}[] }
type Auction = { id: string; name: string; status: string; startsAt: string; closesAt: string }
type Me = { id: string; email: string; role: string; status: string; active: boolean; emailVerified: boolean }
type Bid = { id: string; amount: number; placedAt: string; voided: boolean }
const MEXICAN_LOCATIONS: Record<string, string[]> = {
  Aguascalientes: ['Aguascalientes'], 'Baja California': ['Mexicali', 'Tijuana', 'Ensenada'], 'Baja California Sur': ['La Paz', 'Los Cabos'],
  Campeche: ['Campeche', 'Carmen'], Chiapas: ['Tuxtla Gutiérrez', 'Tapachula'], Chihuahua: ['Chihuahua', 'Juárez'],
  'Ciudad de México': ['Álvaro Obregón', 'Coyoacán', 'Cuauhtémoc', 'Iztapalapa'], Coahuila: ['Saltillo', 'Torreón'], Colima: ['Colima', 'Manzanillo'],
  Durango: ['Durango', 'Gómez Palacio'], Guanajuato: ['Guanajuato', 'León', 'Celaya'], Guerrero: ['Chilpancingo', 'Acapulco'],
  Hidalgo: ['Pachuca', 'Tulancingo'], Jalisco: ['Guadalajara', 'Zapopan', 'Puerto Vallarta'], 'Estado de México': ['Toluca', 'Ecatepec', 'Naucalpan'],
  Michoacán: ['Morelia', 'Uruapan'], Morelos: ['Cuernavaca', 'Jiutepec'], Nayarit: ['Tepic', 'Bahía de Banderas'],
  'Nuevo León': ['Monterrey', 'Guadalupe', 'San Pedro Garza García'], Oaxaca: ['Oaxaca de Juárez', 'Salina Cruz'], Puebla: ['Puebla', 'Tehuacán'],
  Querétaro: ['Querétaro', 'San Juan del Río'], 'Quintana Roo': ['Chetumal', 'Benito Juárez'], 'San Luis Potosí': ['San Luis Potosí', 'Soledad de Graciano Sánchez'],
  Sinaloa: ['Culiacán', 'Mazatlán'], Sonora: ['Hermosillo', 'Cajeme'], Tabasco: ['Villahermosa', 'Cárdenas'], Tamaulipas: ['Ciudad Victoria', 'Reynosa', 'Tampico'],
  Tlaxcala: ['Tlaxcala', 'Apizaco'], Veracruz: ['Xalapa', 'Veracruz', 'Coatzacoalcos'], Yucatán: ['Mérida', 'Valladolid'], Zacatecas: ['Zacatecas', 'Fresnillo'],
}
const money = (n = 0) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n)
const date = (v: string) => new Date(v).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
const statusLabel = (value?: string) => ({ EN_REVISION: 'En revisión', EN_REVISION_KYC: 'En revisión', ENVIADO: 'En revisión', DEVUELTO_DATOS_FALTANTES: 'Correcciones solicitadas', DEVUELTO_POR_DATOS_FALTANTES: 'Devuelto para completar datos', PENDIENTE_PAGO: 'Pendiente de pago', PENDIENTE_CFDI_VENDEDOR: 'Pendiente de factura', LISTA_PARA_DISPERSION: 'Lista para dispersión', LIBERADA: 'Liberada', CHECK_IN: 'Ingreso registrado', ADMINISTRADOR: 'Administrador', CONTROLER: 'Control de expedientes', MODERADOR: 'Moderador', OPERADOR_SUBASTA: 'Operador de subastas', CONTADOR: 'Contador', RESGUARDO: 'Personal de resguardo', VENDEDOR: 'Vendedor', COMPRADOR: 'Comprador' } as Record<string, string>)[value ?? ''] ?? (value ?? '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase())
const loginSchema = z.object({ identifier: z.email('Ingresa un correo válido'), password: z.string().min(1, 'Ingresa tu contraseña') })
type LoginValues = z.infer<typeof loginSchema>
const navFor: Record<string, string[]> = { CONTROLER: ['Resumen', 'Solicitudes KYC', 'Revisión de unidades', 'Usuarios', 'Configuración'], ADMINISTRADOR: ['Resumen', 'Solicitudes KYC', 'Revisión de unidades', 'Usuarios', 'Configuración'], MODERADOR: ['Resumen', 'Solicitudes KYC', 'Revisión de unidades'], VENDEDOR: ['Resumen', 'Mi solicitud', 'Mis unidades', 'Subastas', 'Tesorería'], COMPRADOR: ['Resumen', 'Mi solicitud', 'Vender mi auto', 'Explorar lotes', 'Mis adjudicaciones'], CONTADOR: ['Resumen', 'Dispersiones', 'Libro mayor'], RESGUARDO: ['Resumen', 'Entregas'], OPERADOR_SUBASTA: ['Resumen', 'Subastas'] }

export default function App() {
  const [session, sessionUpdate] = useState<Session | null>(() => getSession())
  const [me, setMe] = useState<Me | null>(null)
  const [page, setPage] = useState('Explorar lotes')
  const [authMode, setAuthMode] = useState<'login' | 'recover' | 'onboarding'>('login')
  const [showAuth, setShowAuth] = useState(false)
  const [activeLot, setActiveLot] = useState<Lot | null>(null)
  const [toast, setToast] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const lots = useQuery({ queryKey: ['lots'], queryFn: () => request<Page<Lot>>('/lots?pageNumber=1&pageSize=24') })
  const auctions = useQuery({ queryKey: ['auctions'], queryFn: () => request<Page<Auction>>('/auctions?pageNumber=1&pageSize=25') })
  const reviewStats = useQuery({ queryKey: ['review-kpis'], queryFn: () => request<{ pending: number; active: number; rejected: number }>('/reviews/kpis'), enabled: !!session && ['CONTROLER', 'ADMINISTRADOR', 'MODERADOR'].includes(me?.role ?? '') })
  useEffect(() => { if (session) request<Me>('/users/me').then(user => { setMe(user); setPage(navFor[user.role]?.[0] ?? 'Resumen') }).catch(() => { setSession(null); sessionUpdate(null) }) }, [session])
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 3600) }
  const onLogout = async () => { try { await request('/auth/tokens/current', { method: 'DELETE' }) } catch { /* local logout still clears the expired session */ } setSession(null); sessionUpdate(null); setMe(null); setPage('Explorar lotes') }
  const sellerProfile = useQuery({ queryKey: ['seller-profile'], queryFn: () => request<Onboarding>('/onboarding/me/seller'), enabled: !!session && me?.role === 'COMPRADOR', retry: false })
  const nav = me ? me.role === 'COMPRADOR' && sellerProfile.data?.active ? [...(navFor[me.role] ?? []), 'Mis unidades'] : navFor[me.role] ?? ['Resumen'] : ['Explorar lotes', 'Cómo funciona']
  return <div className="app-shell">
    {me && <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}><div className="brand"><div className="brand-mark"><Gavel size={20}/></div><div><b>SUBASTA</b><small>MARKETPLACE VEHICULAR</small></div><button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={19}/></button></div><div className="workspace"><span className="workspace-dot"/><div><strong>Operación México</strong><small>Entorno productivo</small></div><ChevronRight size={15}/></div><div className="nav-label">ESPACIO DE TRABAJO</div><nav>{nav.map(item => <button key={item} className={`nav-item ${page === item ? 'nav-active' : ''}`} onClick={() => { setPage(item); setActiveLot(null); setMobileOpen(false) }}><NavIcon label={item}/>{item}{item.includes('Solicitudes') && <span className="nav-count">{reviewStats.data?.pending ?? 0}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="trust-note"><ShieldCheck size={16}/><span>Operación segura<br/><small>Sesión cifrada y auditada</small></span></div><div className="profile"><div className="avatar">{me.email.slice(0,1).toUpperCase()}</div><div><b>{me.email}</b><small>{statusLabel(me.role)}</small></div><button onClick={onLogout} aria-label="Cerrar sesión"><LogOut size={17}/></button></div></div></aside>}
    <main className={me ? 'main-content with-sidebar' : 'main-content'}><header className="topbar">{me ? <><button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu/></button><div className="breadcrumbs">Plataforma <ChevronRight size={14}/><b>{page}</b></div></> : <><div className="public-brand"><div className="brand-mark"><Gavel size={19}/></div><b>SUBASTA</b></div><nav className="public-nav"><a href="#lotes">Subastas</a><a href="#como-funciona">Cómo funciona</a><a href="#soporte">Ayuda</a></nav></>}<div className="top-actions">{session && <button className="icon-button" aria-label="Notificaciones"><Bell size={18}/><i/></button>}{!me && <Button onClick={() => {setAuthMode('login');setShowAuth(true)}}>Iniciar sesión <ArrowRight size={15}/></Button>}{me && <div className="top-avatar">{me.email.slice(0,1).toUpperCase()}</div>}</div></header>
      {me ? <><div className="content-wrap">{activeLot ? <LotRoom lot={activeLot} notify={notify} onBack={() => setActiveLot(null)}/> : <RoleView page={page} role={me.role} lots={lots.data?.entities ?? []} auctions={auctions.data?.entities ?? []} onLot={setActiveLot} notify={notify}/>}</div></> : <PublicView lots={lots.data?.entities ?? []} auctions={auctions.data?.entities ?? []} loading={lots.isLoading} onLot={setActiveLot} onLogin={() => {setAuthMode('login');setShowAuth(true)}}/>}
    </main>
    {activeLot && !me && <LotModal lot={activeLot} close={() => setActiveLot(null)} login={() => {setAuthMode('login');setShowAuth(true)}}/>}
    {showAuth && (authMode === 'login' ? <LoginModal onClose={() => setShowAuth(false)} onSuccess={value => { setSession(value); sessionUpdate(value); setShowAuth(false) }} onRecover={() => setAuthMode('recover')} onOnboarding={() => setAuthMode('onboarding')}/> : <FlowModal mode={authMode} close={() => setAuthMode('login')} notify={notify}/>) }
    {toast && <div className="toast"><Check size={17}/>{toast}</div>}
  </div>
}
function NavIcon({ label }: { label: string }) { if (label.includes('Resumen')) return <LayoutDashboard size={18}/>; if (label.includes('unidades') || label.includes('vehículos')) return <CarFront size={18}/>; if (label.includes('Subasta') || label.includes('lotes')) return <Gavel size={18}/>; if (label.includes('Tesorería') || label.includes('mayor') || label.includes('Dispersiones')) return <WalletCards size={18}/>; if (label.includes('Solicitudes') || label.includes('Usuarios')) return <Users size={18}/>; if (label.includes('Entrega')) return <FileCheck2 size={18}/>; return <Activity size={18}/> }

function PublicView({ lots, auctions, loading, onLot, onLogin }: { lots: Lot[]; auctions: Auction[]; loading: boolean; onLot: (lot: Lot) => void; onLogin: () => void }) {
  const live = auctions.filter(a => a.status === 'EN_CURSO').length
  return <><section className="hero"><div className="hero-copy"><div className="eyebrow"><span/> SUBASTAS VEHICULARES CERTIFICADAS</div><h1>Encuentra tu próximo<br/><em>gran vehículo.</em></h1><p>Accede a subastas transparentes, unidades verificadas y una experiencia de compra segura de principio a fin.</p><div className="hero-buttons"><Button onClick={() => document.getElementById('lotes')?.scrollIntoView({ behavior: 'smooth' })}>Explorar lotes <ArrowRight size={16}/></Button><button className="text-button" onClick={() => document.getElementById('como-funciona')?.scrollIntoView({ behavior: 'smooth' })}>Conoce cómo funciona <ChevronRight size={15}/></button></div><div className="hero-proof"><span><ShieldCheck size={16}/> Unidades verificadas</span><span><Activity size={16}/> Ofertas en tiempo real</span><span><Check size={16}/> Proceso transparente</span></div></div><div className="hero-visual"><div className="hero-glow"/><div className="hero-car" role="img" aria-label="Vehículo premium"><div className="car-label">SELECCIÓN DESTACADA <span>01 / 08</span></div><div className="car-img"/><div className="car-meta"><div><b>Oportunidad destacada</b><small>Unidad vehicular · expediente verificado</small></div><div className="price"><small>OFERTA ACTUAL</small><b className="mono">{lots[0] ? money(lots[0].currentBid??lots[0].startingPrice) : "—"}</b></div></div><div className="live-pill"><i/> PUJA EN CURSO</div></div><div className="float-stat"><div className="float-icon"><Gavel size={17}/></div><div><b>{live} subastas activas</b><small>Oportunidades ahora</small></div><span className="pulse-dot"/></div><div className="visual-grid"/></div></section><section className="trust-strip"><div><b>Verificado</b><span>expediente de cada unidad</span></div><i/><div><b>En vivo</b><span>pujas visibles en tiempo real</span></div><i/><div><b>Seguro</b><span>pagos con trazabilidad</span></div><i/><div className="trust-logos"><span>STP</span><span>mercado pago</span><span>AMIS</span></div></section><section id="lotes" className="public-section"><div className="section-heading"><div><div className="eyebrow dark"><span/> INVENTARIO DISPONIBLE</div><h2>Unidades que valen la pena</h2><p>Explora oportunidades seleccionadas y verificadas por nuestro equipo.</p></div><div className="section-controls"><button className="filter-button"><Search size={16}/> Buscar lote</button><button className="filter-button">Todas las categorías <ChevronRight size={15}/></button></div></div><div className="lot-grid">{loading ? Array.from({ length: 4 }, (_, i) => <div className="lot-skeleton" key={i}/>) : lots.length ? lots.slice(0, 8).map((lot, i) => <LotCard key={lot.id} lot={lot} index={i} onClick={() => onLot(lot)}/>) : <Card className="empty-card"><Gavel size={25}/><b>Próximas oportunidades en preparación</b><span>Vuelve pronto para explorar el inventario.</span></Card>}</div><div className="center-action"><button className="text-button" onClick={onLogin}>Crear cuenta para participar <ArrowRight size={15}/></button></div></section><section id="como-funciona" className="how-section"><div className="eyebrow"><span/> PARTICIPAR ES SENCILLO</div><h2>Confianza en cada paso</h2><div className="how-grid">{[['01','Crea tu cuenta','Completa tu registro y validación de identidad en pocos minutos.'],['02','Explora y oferta','Consulta el expediente de cada vehículo y participa en vivo.'],['03','Cierra con confianza','Paga de forma protegida y coordina la entrega de tu unidad.']].map(([n,t,d])=><Card key={n}><span className="step-number">{n}</span><h3>{t}</h3><p>{d}</p></Card>)}</div></section><footer id="soporte"><div className="public-brand"><div className="brand-mark"><Gavel size={18}/></div><b>SUBASTA</b></div><span>© 2026 SUBASTA. Transparencia en cada oferta.</span><span>Soporte · Aviso de privacidad</span></footer></>
}
function LotCard({ lot, index, onClick }: { lot: Lot; index: number; onClick: () => void }) { return <button className="lot-card" onClick={onClick}><div className={`lot-image image-${index % 4}`}><span className="lot-status"><i/> {lot.status === 'EN_CURSO' ? 'EN VIVO' : statusLabel(lot.status)}</span><span className="lot-fav">♡</span><div className="photo-count">Vista ilustrativa</div></div><div className="lot-details"><div className="lot-title"><b>{[`Unidad ${lot.unitId.slice(0,8)}`,`Unidad ${lot.unitId.slice(0,8)}`,`Unidad ${lot.unitId.slice(0,8)}`,`Unidad ${lot.unitId.slice(0,8)}`][index % 4]}</b><Badge tone={lot.status === 'EN_CURSO' ? 'green' : 'amber'}>{statusLabel(lot.status)}</Badge></div><p>Unidad <span className="mono">{lot.unitId.slice(0,8)}</span> · expediente de subasta</p><div className="lot-divider"/><div className="lot-meta"><div><small>PUJA ACTUAL</small><b className="mono">{money(lot.currentBid ?? lot.startingPrice)}</b></div><div className="lot-time"><Clock3 size={14}/><span>Finaliza<br/><b>{date(lot.closesAt)}</b></span></div></div><div className="lot-cta">Ver unidad <ArrowRight size={15}/></div></div></button> }

function RoleView({ page, role, lots, auctions, onLot, notify }: { page: string; role: string; lots: Lot[]; auctions: Auction[]; onLot: (lot: Lot) => void; notify: (message: string) => void }) {
  if (page.includes('Explorar')) return <div className="internal-page"><PageTitle title="Explorar lotes" subtitle="Unidades verificadas con ofertas transparentes en tiempo real."/><div className="lot-grid">{lots.map((l,i)=><LotCard key={l.id} lot={l} index={i} onClick={() => onLot(l)}/>)}</div></div>
  if (page.includes('Solicitudes')) return <Reviews notify={notify}/>
  if (page === 'Vender mi auto') return <SellerUpgradePortal notify={notify}/>
  if (page.includes('Mi solicitud')) return <OnboardingPortal notify={notify}/>
  if (page.includes('unidades')) return <Units role={role === 'COMPRADOR' ? 'VENDEDOR' : role} notify={notify}/>
  if (page.includes('Dispersiones') || page.includes('Tesorería')) return <Treasury notify={notify}/>
  if (page.includes('mayor')) return <Ledger/>
  if (page.includes('Entrega')) return <Deliveries notify={notify}/>
  if (page.includes('Configuración')) return <Settings notify={notify}/>
  if (page.includes('Usuarios')) return <UsersPage notify={notify}/>
  if (page.includes('adjudicaciones')) return <Awards notify={notify}/>
  return <Dashboard role={role} lots={lots} auctions={auctions} onLot={onLot} notify={notify}/>
}

function LotRoom({ lot, notify, onBack }: { lot: Lot; notify: (message: string) => void; onBack: () => void }) {
 const [now,setNow]=useState(Date.now()); const serverOffset=useRef(0); const [bid,setBid]=useState(''); const [events,setEvents]=useState<string[]>([]); const [extended,setExtended]=useState(false)
 const bids=useQuery({queryKey:['bids',lot.id],queryFn:()=>request<Page<Bid>>(`/lots/${lot.id}/bids?pageNumber=1&pageSize=20`)})
 const mutation=useMutation({mutationFn:(amount:number)=>request(`/lots/${lot.id}/bids`,{method:'POST',body:{amount},idempotent:true}),onSuccess:()=>{notify('Tu puja quedó registrada.');setBid('');void bids.refetch() },onError:e=>notify(e instanceof Error?e.message:'No se pudo registrar la puja')})
 useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()+serverOffset.current),1000);return()=>clearInterval(t)},[])
 useEffect(()=>{const controller=new AbortController();const consume=async()=>{try{const response=await authorizedFetch(`/auctions/${lot.auctionId}/events/stream`,{signal:controller.signal});if(!response.ok||!response.body)return;const serverDate=response.headers.get('Date');if(serverDate){serverOffset.current=Date.parse(serverDate)-Date.now();setNow(Date.now()+serverOffset.current)}const reader=response.body.getReader();const decoder=new TextDecoder();let buffer='';while(!controller.signal.aborted){const chunk=await reader.read();if(chunk.done)break;buffer+=decoder.decode(chunk.value,{stream:true});const frames=buffer.split('\n\n');buffer=frames.pop()??'';for(const frame of frames){const data=frame.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trim()).join('\n');if(!data)continue;setEvents(old=>[data,...old].slice(0,5));try{const payload=JSON.parse(data) as {type?:string;closesAt?:string;serverTimestamp?:string};if(payload.type?.includes('EXTEND'))setExtended(true);if(payload.serverTimestamp){serverOffset.current=Date.parse(payload.serverTimestamp)-Date.now();setNow(Date.now()+serverOffset.current)}}catch{/* event payload may be plain text */}}}}catch(error){if(!controller.signal.aborted)console.warn('SSE disconnected',error)}};void consume();return()=>controller.abort()},[lot.auctionId])
 const left=Math.max(0,new Date(lot.closesAt).getTime()-now);const current=lot.currentBid??lot.startingPrice;const minimum=current+(lot.minimumIncrement??1000)
 return <div className="room-page"><button className="back-link" onClick={onBack}>‹ Volver a subastas</button><PageTitle title="Sala de subastas" subtitle={`Lote ${lot.id.slice(0,8).toUpperCase()} · En vivo`}/><div className="room-grid"><div><div className="room-image"><div className="room-car-shape"/><div className="live-pill"><i/> TRANSMISIÓN EN VIVO</div><button className="room-arrow">‹</button><button className="room-arrow next">›</button></div><Card className="panel room-info"><div><h2>Unidad vehicular</h2><p>2023 · 18,400 km · Automático · VIN <span className="mono">5UXCR6C0XP9K21842</span></p></div><div className="spec-grid">{[['Motor','3.0L TwinPower Turbo'],['Tracción','Integral xDrive'],['Combustible','Gasolina'],['Condición','Inspeccionado']].map(([a,b])=><div key={a}><small>{a}</small><b>{b}</b></div>)}</div><div className="document-row"><FileCheck2 size={19}/><div><b>Expediente del vehículo</b><small>Contenido documental protegido</small></div><span className="muted">Requiere sesión</span></div></Card></div><div className="bid-panel"><Card className="bid-card"><div className="bid-head"><span><i/> SUBASTA EN CURSO</span><span className="mono">LOTE {lot.id.slice(0,4).toUpperCase()}</span></div><div className="countdown-label">TIEMPO RESTANTE</div><div className="countdown mono">{Math.floor(left/3600000).toString().padStart(2,'0')}<i>:</i>{Math.floor(left/60000%60).toString().padStart(2,'0')}<i>:</i>{Math.floor(left/1000%60).toString().padStart(2,'0')}</div><div className="server-note"><span/> Reloj sincronizado con servidor</div>{extended&&<div className="extension-alert"><Clock3 size={15}/> Tiempo extendido por oferta reciente</div>}<div className="bid-current"><span>PUJA ACTUAL</span><b className="mono">{money(current)}</b><small>Incremento mínimo: {money(lot.minimumIncrement)}</small></div><Field label="Tu oferta (MXN)"><Input type="number" min={minimum} step={lot.minimumIncrement} value={bid} onChange={e=>setBid(e.target.value)} placeholder={String(minimum)}/></Field><div className="bid-suggestions">{[1,2,5].map(n=><button key={n} onClick={()=>setBid(String(minimum+(n-1)*lot.minimumIncrement))}>+{n} incremento{n>1?'s':''}</button>)}</div><Button className="bid-submit" disabled={!bid||Number(bid)<minimum||mutation.isPending} onClick={()=>{if(window.confirm(`Confirmas una oferta de ${money(Number(bid))}?`))mutation.mutate(Number(bid))}}>{mutation.isPending?'Registrando…':'Confirmar oferta'} <Gavel size={16}/></Button><div className="bid-terms"><ShieldCheck size={15}/> Oferta vinculante · Depósito de garantía requerido</div></Card><Card className="panel live-history"><div className="panel-heading"><div><h3>Historial de ofertas</h3><p>Actualización en vivo</p></div><span className="live-pill small"><i/> LIVE</span></div>{(bids.data?.entities??[]).map((b,i)=><div className={`bid-history-row ${i===0?'top-bid':''}`} key={b.id}><div className="bidder-avatar">{i===0?'✓':'••'}</div><div><b>{i===0?'Oferta más alta':'Participante verificado'}</b><small>{date(b.placedAt)}</small></div><strong className="mono">{money(b.amount)}</strong></div>)}{events.map((e,i)=><div className="live-event" key={`${i}-${e}`}>{e}</div>)}{!bids.data?.entities.length&&<div className="empty-inline">Aún no hay ofertas.</div>}</Card></div></div></div>
}
function LotModal({lot,close,login}:{lot:Lot;close:()=>void;login:()=>void}) {const detail=useQuery({queryKey:['lot',lot.id],queryFn:()=>request<Lot>(`/lots/${lot.id}`)});const photos=detail.data?.photos??lot.photos??[];return <div className="modal-backdrop" onClick={close}><div className="modal lot-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={close}><X/></button><div className="modal-car-image image-0">{photos.find(p=>p.url)?.url?<img src={`${import.meta.env.VITE_API_BASE_URL??'/api/v1'}${photos.find(p=>p.url)?.url}`} alt="Fotografía del lote"/>:<div className="photo-empty">Fotografías próximamente</div>}</div><div className="modal-body"><Badge tone="green">{statusLabel(lot.status)}</Badge><h2>Unidad vehicular</h2><p>Lote <span className="mono">{lot.id.slice(0,8)}</span></p><div className="modal-price"><small>PUJA ACTUAL</small><b className="mono">{money(lot.currentBid??lot.startingPrice)}</b></div><div className="photo-strip">{Array.from({length:14},(_,i)=>{const photo=photos[i];return <div className="thumb" key={photo?.slot??i}>{photo?.url?<img src={`${import.meta.env.VITE_API_BASE_URL??'/api/v1'}${photo.url}`} alt={photo.slot}/>:<small>{photo?.slot??`FOTO ${i+1}`}</small>}</div>})}</div><p>Factura y documentos del expediente se consultan con acceso autorizado.</p><Button onClick={login}>Acceder y ofertar <ArrowRight size={15}/></Button></div></div></div>}

function LoginModal({onClose,onSuccess,onRecover,onOnboarding}:{onClose:()=>void;onSuccess:(s:Session)=>void;onRecover:()=>void;onOnboarding:()=>void}) {
 const form=useForm<LoginValues>({resolver:zodResolver(loginSchema)});const [error,setError]=useState('');const mutation=useMutation({mutationFn:(v:LoginValues)=>request<Session>('/auth/tokens',{method:'POST',authenticated:false,body:{grantType:'password',...v}}),onSuccess,onError:e=>setError(e instanceof HttpError?`${e.message}`:e.message)});
 return <div className="auth-overlay"><div className="auth-panel"><div className="auth-brand"><div className="brand-mark"><Gavel size={20}/></div><b>SUBASTA</b><button className="modal-close" onClick={onClose}><X/></button></div><div className="auth-content"><h2>Bienvenido de vuelta</h2><p>Ingresa a tu espacio para continuar.</p><form onSubmit={form.handleSubmit(v=>mutation.mutate(v))}><Field label="Correo electrónico" error={form.formState.errors.identifier?.message}><Input type="email" autoComplete="username" placeholder="nombre@empresa.com" {...form.register('identifier')}/></Field><Field label="Contraseña" error={form.formState.errors.password?.message}><Input type="password" autoComplete="current-password" placeholder="Tu contraseña" {...form.register('password')}/></Field><div className="auth-link-row"><span/><button type="button" onClick={onRecover}>¿Olvidaste tu contraseña?</button></div>{error&&<div className="form-error">{error}</div>}<Button className="full-width" disabled={mutation.isPending}>{mutation.isPending?'Verificando…':'Iniciar sesión'} <ArrowRight size={16}/></Button></form><div className="auth-separator"><span/> o <span/></div><div className="signup-prompt">¿Aún no tienes cuenta? <button onClick={onOnboarding}>Solicitar acceso <ArrowRight size={14}/></button></div></div><div className="auth-foot">© 2026 SUBASTA · Aviso de privacidad · Términos y condiciones</div></div></div>
}

function FlowModal({ mode, close, notify }: { mode: 'recover' | 'onboarding'; close: () => void; notify: (s: string) => void }) {
  const otpRefs = useRef<Array<HTMLInputElement | null>>([])
  const [step, setStep] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState('')
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [serverField, setServerField] = useState<OnboardingField | null>(null)
  const [token, setToken] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [role, setRole] = useState<'COMPRADOR' | 'VENDEDOR'>('COMPRADOR')
  const [selectedState, setSelectedState] = useState('')
  const schema = z.object({
    email: z.email('Ingresa un correo válido'), password: z.string(), nombreCompleto: z.string(),
    rfc: z.string(), curp: z.string(), clabe: z.string(), regimenFiscal: z.string(), telefono: z.string(),
    estado: z.string(), ciudad: z.string(), codigoPostal: z.string(), colonia: z.string(), calle: z.string(),
  }).superRefine((v, ctx) => {
    if (mode === 'recover' && !token) return
    if (v.password.length < 12) ctx.addIssue({ code: 'custom', path: ['password'], message: 'La contraseña debe tener al menos 12 caracteres' })
    if (!/[A-Z]/.test(v.password)) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega una mayúscula' })
    if (!/[a-z]/.test(v.password)) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega una minúscula' })
    if (!/\d/.test(v.password)) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega un número' })
    if (!/[^A-Za-z0-9]/.test(v.password)) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega un símbolo' })
    if (mode !== 'onboarding') return
    if (v.nombreCompleto.trim().length < 3) ctx.addIssue({ code: 'custom', path: ['nombreCompleto'], message: 'Escribe al menos 3 caracteres' })
    if (v.nombreCompleto.length > 150) ctx.addIssue({ code: 'custom', path: ['nombreCompleto'], message: 'Máximo 150 caracteres' })
    for (const [field, label] of [['telefono','Ingresa tu teléfono'],['estado','Selecciona un estado'],['ciudad','Selecciona una ciudad o municipio'],['codigoPostal','Ingresa tu código postal'],['colonia','Ingresa tu colonia'],['calle','Ingresa tu calle']] as const) {
      if (!v[field].trim()) ctx.addIssue({ code: 'custom', path: [field], message: label })
    }
    if (!isValidRfc(v.rfc)) ctx.addIssue({ code: 'custom', path: ['rfc'], message: 'Ingresa un RFC válido de 12 o 13 caracteres' })
    if (!isValidCurp(v.curp)) ctx.addIssue({ code: 'custom', path: ['curp'], message: 'Ingresa una CURP válida de 18 caracteres' })
    if (role === 'VENDEDOR' && !v.clabe) ctx.addIssue({ code: 'custom', path: ['clabe'], message: 'La CLABE es obligatoria para vendedores' })
    if (v.clabe && !isValidClabe(v.clabe)) ctx.addIssue({ code: 'custom', path: ['clabe'], message: clabeError(v.clabe) ?? 'CLABE inválida' })
    if (role === 'VENDEDOR' && !['601','603','605','606','612','626'].includes(v.regimenFiscal)) ctx.addIssue({ code: 'custom', path: ['regimenFiscal'], message: 'Selecciona tu régimen fiscal' })
  })
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema), mode: 'onChange', reValidateMode: 'onChange',
    defaultValues: { email: '', password: '', nombreCompleto: '', rfc: '', curp: '', clabe: '', regimenFiscal: '', telefono: '', estado: '', ciudad: '', codigoPostal: '', colonia: '', calle: '' },
  })
  const password = form.watch('password')
  const emailValue = form.watch('email')
  const filesReady = mode !== 'onboarding' || files.length > 0
  const readyToSendCode = form.formState.isValid && filesReady

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const send = async () => {
    if (mode === 'onboarding' && !await form.trigger()) return
    if (mode === 'onboarding' && !files.length) return
    try {
      setError(''); setApiError(null); setServerField(null)
      await request('/auth/otp/send', { method: 'POST', authenticated: false, body: { email, proposito: mode === 'recover' ? 'RECUPERACION' : 'REGISTRO' } })
      setStep(true)
      setCooldown(60)
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo enviar el código') }
  }
  const verify = async () => {
    try {
      const result = await request<{ verifiedEmailToken: string }>('/auth/otp/verify', { method: 'POST', authenticated: false, body: { email, code } })
      setToken(result.verifiedEmailToken)
      setStep(false)
      notify('Correo verificado correctamente.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Código incorrecto') }
  }
  const submit = form.handleSubmit(async values => {
    try {
      if (mode === 'recover') {
        await request('/auth/password-resets', { method: 'POST', authenticated: false, body: { verifiedEmailToken: token, newPassword: values.password } })
        notify('Contraseña actualizada.')
        close()
        return
      }
      const data = new FormData()
      if (!token) { setError('Verifica tu correo antes de enviar el registro.'); return }
      data.append('datos', new Blob([JSON.stringify({ email: values.email, password: values.password, nombreCompleto: values.nombreCompleto, rfc: values.rfc, curp: values.curp, clabe: values.clabe, regimenFiscal: values.regimenFiscal, verifiedEmailToken: token })], { type: 'application/json' }))
      files.forEach(file => data.append('files', file))
      await request(role === 'COMPRADOR' ? '/onboarding/buyers' : '/onboarding/sellers', { method: 'POST', authenticated: false, body: data })
      notify(role === 'COMPRADOR' ? 'Solicitud de comprador enviada.' : 'Solicitud de vendedor enviada.')
      close()
    } catch (e) {
      if (e instanceof HttpError) {
        setApiError(e.payload)
        setServerField(fieldFromOnboardingError(e.payload))
        setError(e.payload.message || 'No se pudo crear la solicitud.')
      } else setError(e instanceof Error ? e.message : 'No se pudo completar la solicitud')
    }
  })
  const registerText = (name: 'nombreCompleto' | 'rfc' | 'curp' | 'clabe' | 'telefono' | 'codigoPostal' | 'colonia' | 'calle') => ({
    ...form.register(name),
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      let value = event.target.value
      if (name === 'rfc' || name === 'curp') value = value.toUpperCase()
      if (name === 'clabe') value = value.replace(/\D/g, '')
      if (serverField === name) { setServerField(null); setApiError(null); setError('') }
      form.setValue(name, value, { shouldDirty: true, shouldValidate: true })
    },
  })

  return <div className="modal-backdrop"><div className={`modal flow-modal onboarding-dialog ${mode === 'onboarding' ? 'registration-dialog' : ''}`}>
    <button className="modal-close" onClick={close} aria-label="Cerrar"><X/></button>
    <div className="flow-icon"><ShieldCheck/></div>
    <div className="eyebrow dark"><span/> {mode === 'recover' ? 'RECUPERACIÓN DE ACCESO' : 'REGISTRO DE CUENTA'}</div>
    <h2>{step ? 'Verifica tu correo' : mode === 'recover' ? 'Recupera tu cuenta' : 'Crea tu perfil SUBASTA'}</h2>
    <p>{step ? `Ingresa el código de 6 dígitos enviado a ${email}` : mode === 'recover' ? 'Solicita un código de verificación para crear una nueva contraseña.' : 'Completa tus datos e inicia la validación de identidad.'}</p>
    {step ? <div id="verifyModal" className="otp-step" role="dialog" aria-modal="true" aria-labelledby="verify-title"><h3 id="verify-title">Verifica tu correo electrónico</h3><div className="otp-inputs">{Array.from({ length: 6 }, (_, i) => <Input aria-label={`Dígito ${i + 1}`} key={i} inputRef={el => { otpRefs.current[i] = el }} maxLength={1} inputMode="numeric" value={code[i] ?? ''} onChange={e => { const digit = e.target.value.replace(/\D/g, '').slice(-1); setCode(previous => { const next = previous.padEnd(6, ' ').split(''); next[i] = digit; return next.join('').trimEnd() }); if (digit && i < 5) otpRefs.current[i + 1]?.focus() }} onKeyDown={e => { if (e.key === 'Backspace' && !code[i] && i > 0) otpRefs.current[i - 1]?.focus() }} onPaste={e => { e.preventDefault(); const digits = distributeOtpPaste(e.clipboardData.getData('text')); setCode(digits.join('')); otpRefs.current[Math.min(digits.length, 5)]?.focus() }}/>)}</div>{error && <div className="form-error" role="alert">{error}</div>}<Button className="full-width" disabled={code.length !== 6} onClick={() => void verify()}>Verificar código <ArrowRight size={15}/></Button><button className="resend-link" disabled={cooldown > 0} onClick={() => void send()}>{cooldown ? `Reenviar código en ${cooldown}s` : 'Reenviar código'}</button></div> : <form id="onboardingForm" onSubmit={submit} noValidate>
      <Field label="Correo electrónico" error={form.formState.errors.email?.message}><Input id="email" type="email" required={mode === 'onboarding'} autoComplete="email" value={emailValue} placeholder="nombre@correo.com" aria-invalid={serverField === 'email'} className={serverField === 'email' ? 'server-field-invalid' : ''} {...form.register('email')} onChange={e => { if (serverField === 'email') { setServerField(null); setApiError(null); setError('') }; if (e.target.value !== emailValue) setToken(''); form.setValue('email', e.target.value, { shouldDirty: true, shouldValidate: true }); setEmail(e.target.value) }}/></Field>
      {mode === 'onboarding' && <>
        <Field label="Tipo de cuenta"><select id="tipoCuenta" name="tipoCuenta" className="input" value={role} onChange={e => { setRole(e.target.value as 'COMPRADOR' | 'VENDEDOR'); void form.trigger(['clabe','regimenFiscal']) }}><option value="COMPRADOR">Comprador · depósito de garantía $5,000</option><option value="VENDEDOR">Vendedor</option></select></Field>
        <div className="form-grid onboarding-grid">
          <Field label="Nombre o razón social" error={form.formState.errors.nombreCompleto?.message}><Input id="nombreCompleto" required {...registerText('nombreCompleto')} maxLength={150} placeholder="Nombre legal"/></Field>
          <Field label="RFC" error={form.formState.errors.rfc?.message}><Input id="rfc" required {...registerText('rfc')} aria-invalid={serverField === 'rfc'} className={serverField === 'rfc' ? 'server-field-invalid' : ''} maxLength={13} placeholder="RFC"/><small className="field-counter">{form.watch('rfc').length}/13</small></Field>
          <Field label="CURP" error={form.formState.errors.curp?.message}><Input id="curp" required {...registerText('curp')} aria-invalid={serverField === 'curp'} className={serverField === 'curp' ? 'server-field-invalid' : ''} maxLength={18} placeholder="18 caracteres"/><small className="field-counter">{form.watch('curp').length}/18</small></Field>
          <Field label="CLABE" error={form.formState.errors.clabe?.message ?? (role === 'VENDEDOR' && !form.watch('clabe') ? 'La CLABE es obligatoria para vendedores' : clabeError(form.watch('clabe')))}><Input id="clabe" required={role === 'VENDEDOR'} aria-invalid={serverField === 'clabe'} className={serverField === 'clabe' ? 'server-field-invalid' : ''} {...registerText('clabe')} maxLength={18} inputMode="numeric" placeholder="18 dígitos"/><small className="field-counter">{form.watch('clabe').length}/18</small></Field>
          {role === 'VENDEDOR'&&<Field label="Régimen fiscal" error={form.formState.errors.regimenFiscal?.message}><select className="input" {...form.register('regimenFiscal')}><option value="">Selecciona tu régimen fiscal</option>{[['601','General de Ley Personas Morales'],['603','Personas Morales con Fines no Lucrativos'],['605','Sueldos y Salarios'],['606','Arrendamiento'],['612','Personas Físicas con Actividades Empresariales'],['626','Régimen Simplificado de Confianza']].map(([value,label])=><option key={value} value={value}>{value} · {label}</option>)}</select></Field>}
        </div>
        <DocumentDropzone files={files} onChange={setFiles} requiredError={files.length === 0}/>
      </>}
      {mode === 'onboarding' && <Field label="Teléfono" error={form.formState.errors.telefono?.message}><Input id="telefono" type="tel" autoComplete="tel" required {...registerText('telefono')} maxLength={20} placeholder="10 dígitos"/></Field>}
      <Field label="Contraseña" error={form.formState.errors.password?.message}><Input id="password" type="password" autoComplete="new-password" required={mode === 'onboarding'} minLength={12} maxLength={128} {...form.register('password')}/><small className="field-counter">{password.length} caracteres · mínimo 12</small>{mode === 'onboarding' && <PasswordChecklist value={password}/>}</Field>
      {mode === 'onboarding' && <div className="address-fields">
        <Field label="Estado" error={form.formState.errors.estado?.message}><select id="estado" name="estado" className="input" required value={selectedState} onChange={event => { const value = event.target.value; setSelectedState(value); form.setValue('estado', value, { shouldValidate: true }); form.setValue('ciudad', '', { shouldValidate: true }) }}><option value="">Selecciona un estado</option>{Object.keys(MEXICAN_LOCATIONS).map(state => <option key={state} value={state}>{state}</option>)}</select></Field>
        <Field label="Ciudad" error={form.formState.errors.ciudad?.message}><select id="ciudad" className="input" required disabled={!selectedState} {...form.register('ciudad')}><option value="">Selecciona una ciudad o municipio</option>{(MEXICAN_LOCATIONS[selectedState] ?? []).map(city => <option key={city} value={city}>{city}</option>)}</select></Field>
        <Field label="Código postal" error={form.formState.errors.codigoPostal?.message}><Input id="codigoPostal" required list="cpList" inputMode="numeric" maxLength={5} {...registerText('codigoPostal')} placeholder="5 dígitos"/><datalist id="cpList"><option value="01000"/><option value="06000"/><option value="44100"/><option value="64000"/><option value="80000"/></datalist></Field>
        <Field label="Colonia" error={form.formState.errors.colonia?.message}><Input id="colonia" required list="coloniaList" {...registerText('colonia')}/><datalist id="coloniaList"><option value="Centro"/><option value="Del Valle"/><option value="Industrial"/><option value="Roma Norte"/></datalist></Field>
        <Field label="Calle" error={form.formState.errors.calle?.message}><Input id="calle" required list="calleList" {...registerText('calle')}/><datalist id="calleList"><option value="Insurgentes"/><option value="Reforma"/><option value="Hidalgo"/></datalist></Field>
      </div>}
      {error && <div className="form-error onboarding-server-error" role="alert"><b>{error}</b>{apiError?.details?.length ? <ul>{apiError.details.map((detail, index) => <li key={`${detail.field ?? 'detalle'}-${index}`}>{[detail.field, detail.constraint].filter(Boolean).join(' · ')}</li>)}</ul> : null}</div>}
      {!token ? <Button type="button" className="full-width" disabled={!readyToSendCode} onClick={() => void send()}>Enviar código de verificación <ArrowRight size={15}/></Button> : <><div className="verified-note"><Check size={16}/> Correo verificado</div><Button className="full-width">{mode === 'recover' ? 'Actualizar contraseña' : 'Enviar solicitud'} <ArrowRight size={15}/></Button></>}
    </form>}
    <button className="resend-link" onClick={close}>Volver a inicio de sesión</button>
  </div></div>
}

function PasswordChecklist({ value }: { value: string }) {
  const rules = [['12+ caracteres', value.length >= 12], ['Una mayúscula', /[A-Z]/.test(value)], ['Una minúscula', /[a-z]/.test(value)], ['Un número', /\d/.test(value)], ['Un símbolo', /[^A-Za-z0-9]/.test(value)]] as const
  return <ul className="password-checklist">{rules.map(([label, valid]) => <li key={label} className={valid ? 'valid' : ''}><Check size={12}/>{label}</li>)}</ul>
}

function DocumentDropzone({ files, onChange, requiredError }: { files: File[]; onChange: (files: File[]) => void; requiredError: boolean }) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const addFiles = (selected: FileList | File[]) => {
    const valid: File[] = []
    const messages: string[] = []
    for (const file of Array.from(selected)) {
      const extension = file.name.split('.').pop()?.toLowerCase()
      if (!['pdf', 'jpg', 'jpeg', 'png'].includes(extension ?? '')) messages.push(`${file.name}: formato no permitido`)
      else if (file.size > 10 * 1024 * 1024) messages.push(`${file.name}: supera 10 MB`)
      else valid.push(file)
    }
    onChange([...files, ...valid.filter(file => !files.some(existing => existing.name === file.name && existing.size === file.size))])
    setError(messages.join('. '))
  }
  const formatSize = (size: number) => `${(size / (1024 * 1024)).toFixed(2)} MB`
  return <div className="field document-dropzone-field"><span className="label">Documentos (PDF, JPG o PNG · máximo 10 MB cada uno)</span>
    <button type="button" className={`document-dropzone ${dragging ? 'is-dragging' : ''}`} onClick={() => inputRef.current?.click()} onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files) }}>
      <UploadCloud size={22}/><span>Haz clic para seleccionar documentos o arrástralos aquí — PDF, JPG o PNG, máx. 10 MB c/u</span>
    </button>
    <input ref={inputRef} className="sr-only" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }}/>
    {error && <small className="error-text">{error}</small>}
    {requiredError && !error && <small className="error-text">Selecciona al menos un documento para continuar.</small>}
    {files.length > 0 && <ul className="selected-files">{files.map((file, index) => <li key={`${file.name}-${file.size}-${index}`}><FileText size={17}/><span className="selected-file-name"><b>{file.name}</b><small>{formatSize(file.size)}</small></span><span className="file-ready-badge">Listo</span><button type="button" aria-label={`Eliminar ${file.name}`} onClick={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}><X size={16}/></button></li>)}</ul>}
  </div>
}
type Onboarding={id:string;userId?:string;folio:string;role:string;status:string;nombreCompleto:string;rfc:string;curp:string;clabe:string|null;regimenFiscal?:string|null;depositReference:string|null;depositAmount:string|null;clabeDestino:string|null;montoMxn:number|null;referenciaUnica:string|null;depositProofSubmitted?:boolean;version:number;active:boolean}
function OnboardingPortal({notify}:{notify:(s:string)=>void}){const qc=useQueryClient();const q=useQuery({queryKey:['onboarding'],queryFn:()=>request<Onboarding>('/onboarding/me')});const [tracking,setTracking]=useState('');const [proof,setProof]=useState<File|null>(null);const app=q.data;const send=async()=>{if(!proof)return;const form=new FormData();form.append('comprobante',proof);try{await request(`/onboarding/me/guarantee-deposits?claveRastreo=${encodeURIComponent(tracking)}`,{method:'POST',body:form});notify('Comprobante enviado para conciliación.');void qc.invalidateQueries({queryKey:['onboarding']})}catch(e){notify(e instanceof Error?e.message:'No se pudo enviar el comprobante')}};return <div className="internal-page"><PageTitle title="Mi solicitud" subtitle="Consulta el estatus de tu expediente y completa los requisitos pendientes."/><Card className="panel"><div className="panel-heading"><div><h3>Expediente {app?.folio??'—'}</h3><p>{app?.role==='VENDEDOR'?'Perfil de vendedor':'Perfil de comprador'}</p></div><Badge tone={app?.active?'green':app?.status==='RECHAZADO'?'red':'amber'}>{statusLabel(app?.status??'Cargando')}</Badge></div>{app?.status==='ENVIADO'&&!app.active&&<div className="pending-profile-card" role="status"><b>Tu perfil aún no se encuentra activo</b><p>Uno de nosotros se comunicará contigo por correo para brindar mayor información sobre cómo activar tu cuenta.</p></div>}<div className="application-status"><div className="status-check"><Check/></div><div><b>{app?.active?'Expediente activo':app?.status==='APROBADO'||app?.status==='VERIFICADO'?'Aprobación emitida':app?.status==='DEVUELTO_DATOS_FALTANTES'?'Se requieren correcciones':'Solicitud en revisión'}</b><p>{app?.active?'Tu cuenta puede participar en SUBASTA.':app?.status==='ENVIADO'?'':'El equipo de cumplimiento notificará cualquier cambio de estatus.'}</p></div></div>{app?.referenciaUnica&&!app.active&&<div className="deposit-card"><div><small>DEPÓSITO DE GARANTÍA</small><b className="mono">{money(app.montoMxn??0)}</b></div><div><small>REFERENCIA ÚNICA</small><b className="mono">{app.referenciaUnica}</b></div><div><small>CLABE SPEI</small><b className="mono">{app.clabeDestino??'No configurada'}</b></div><Field label="Clave de rastreo SPEI"><Input className="mono" value={tracking} onChange={e=>setTracking(e.target.value)}/></Field><Field label="Comprobante"><Input type="file" accept="application/pdf,image/*" onChange={e=>setProof(e.target.files?.[0]??null)}/></Field><Button disabled={!tracking||!proof} onClick={()=>void send()}>Enviar a conciliación <ArrowRight size={14}/></Button></div>}<div className="document-upload"><div><b>Documentación complementaria</b><small>PDF, JPG o PNG · máximo 10 MB</small></div><Input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>10*1024*1024){notify('El archivo excede 10 MB.');return}const data=new FormData();data.append('file',f);void request('/onboarding/me/documents',{method:'POST',body:data}).then(()=>{notify('Documento cargado.');void qc.invalidateQueries({queryKey:['onboarding']})}).catch(err=>notify(err.message))}}/></div></Card></div>}

function SellerUpgradePortal({ notify }: { notify: (message: string) => void }) {
  const qc=useQueryClient()
  const buyer=useQuery({queryKey:['onboarding'],queryFn:()=>request<Onboarding>('/onboarding/me')})
  const seller=useQuery({queryKey:['seller-profile'],queryFn:()=>request<Onboarding>('/onboarding/me/seller'),retry:false})
  const [rfc,setRfc]=useState(''); const [clabe,setClabe]=useState(''); const [regimenFiscal,setRegimenFiscal]=useState(''); const [files,setFiles]=useState<File[]>([])
  const [tracking,setTracking]=useState(''); const [proof,setProof]=useState<File|null>(null); const [error,setError]=useState<{message:string;code?:string;status?:number;details?:{field?:string;constraint?:string}[]}|null>(null)
  useEffect(()=>{if(buyer.data)setRfc(buyer.data.rfc)},[buyer.data])
  const submit=async()=>{setError(null);const body=new FormData();body.append('datos',new Blob([JSON.stringify({rfc,clabe,regimenFiscal})],{type:'application/json'}));files.forEach(file=>body.append('files',file));try{await request('/onboarding/me/seller',{method:'POST',body});notify('Solicitud de perfil vendedor enviada a revisión.');void qc.invalidateQueries({queryKey:['seller-profile']})}catch(reason){if(reason instanceof HttpError)setError(reason.payload);else setError({message:reason instanceof Error?reason.message:'No se pudo enviar la solicitud.'})}}
  const sendDeposit=async()=>{if(!proof)return;setError(null);const body=new FormData();body.append('comprobante',proof);try{await request(`/onboarding/me/seller/guarantee-deposits?claveRastreo=${encodeURIComponent(tracking)}`,{method:'POST',body});notify('Comprobante enviado para conciliar el depósito vendedor.');void qc.invalidateQueries({queryKey:['seller-profile']})}catch(reason){if(reason instanceof HttpError)setError(reason.payload);else setError({message:reason instanceof Error?reason.message:'No se pudo enviar el comprobante.'})}}
  const app=seller.data
  return <div className="internal-page seller-upgrade-page"><PageTitle title="Activar perfil de vendedor" subtitle="Tu cuenta de comprador se conserva. Completa los requisitos de vendedor para publicar tu auto."/>
    {error&&<div className="form-error seller-upgrade-error" role="alert"><b>{error.message}</b>{error.details?.length? <ul>{error.details.map((detail,index)=><li key={index}>{[detail.field,detail.constraint].filter(Boolean).join(' · ')}</li>)}</ul>:null}</div>}
    {!app&&!seller.isLoading&&<Card className="panel seller-upgrade-card"><div className="seller-account-summary"><ShieldCheck size={20}/><div><b>Datos verificados de tu cuenta</b><span>{buyer.data?.nombreCompleto} · {buyer.data?.curp} · {buyer.data?.folio}</span><small>El perfil vendedor usará el mismo correo y CURP de tu cuenta.</small></div></div><div className="seller-fields"><Field label="RFC"><Input className="mono" value={rfc} maxLength={13} onChange={event=>setRfc(event.target.value.toUpperCase())}/></Field><Field label="CLABE para recibir pagos"><Input className="mono" inputMode="numeric" maxLength={18} value={clabe} onChange={event=>setClabe(event.target.value.replace(/\D/g,''))} placeholder="18 dígitos"/><small>{clabe.length}/18 · {clabe ? clabeError(clabe) ?? 'CLABE válida' : 'Verificaremos el dígito de control'}</small></Field><Field label="Régimen fiscal"><select className="input" value={regimenFiscal} onChange={event=>setRegimenFiscal(event.target.value)}><option value="">Selecciona tu régimen</option>{[['601','General de Ley Personas Morales'],['603','Personas Morales con Fines no Lucrativos'],['605','Sueldos y Salarios'],['606','Arrendamiento'],['612','Personas Físicas con Actividades Empresariales'],['626','Régimen Simplificado de Confianza']].map(([code,label])=><option value={code} key={code}>{code} · {label}</option>)}</select></Field><Field label="Documentos de soporte"><Input type="file" accept="application/pdf,image/jpeg,image/png" multiple onChange={event=>setFiles(Array.from(event.target.files??[]))}/><small>{files.length?files.map(file=>file.name).join(', '):'Adjunta identificación, constancia fiscal u otros soportes (PDF/JPG/PNG, hasta 10 MB)'}</small></Field></div><div className="seller-deposit-note"><b>Depósito de garantía vendedor: $3,000 MXN</b><span>Se solicitará después de aprobar tu expediente y deberás enviar el comprobante para activar el perfil.</span></div><Button disabled={!buyer.data||!isValidRfc(rfc)||!isValidClabe(clabe)||!regimenFiscal||!files.length} onClick={()=>void submit()}>Enviar solicitud de vendedor <ArrowRight size={15}/></Button></Card>}
    {seller.isLoading&&<Card className="panel">Cargando estado del perfil vendedor…</Card>}
    {app&&<Card className="panel seller-upgrade-card"><div className="seller-profile-heading"><div><small>PERFIL VENDEDOR · {app.folio}</small><h2>{app.nombreCompleto}</h2><span>RFC {app.rfc} · Régimen {app.regimenFiscal} · CLABE {app.clabe}</span></div><Badge tone={app.active?'green':app.status==='RECHAZADO'?'red':'amber'}>{statusLabel(app.status)}</Badge></div>
      {app.active?<div className="seller-status-callout is-active"><b>Perfil vendedor ACTIVO</b><span>Ya puedes registrar unidades y ofrecer tu auto.</span></div>:['APROBADO','VERIFICADO'].includes(app.status)?<><div className="seller-status-callout"><b>Depósito de garantía pendiente · $3,000 MXN</b><span>Referencia SPEI: <code>{app.depositReference}</code> · CLABE destino: <code>{app.clabeDestino??'No configurada'}</code></span>{app.depositProofSubmitted&&<strong>Comprobante recibido; pendiente de conciliación.</strong>}</div>{!app.depositProofSubmitted&&<div className="seller-deposit-form"><Field label="Clave de rastreo SPEI"><Input className="mono" value={tracking} onChange={event=>setTracking(event.target.value)}/></Field><Field label="Comprobante de depósito"><Input type="file" accept="application/pdf,image/*" onChange={event=>setProof(event.target.files?.[0]??null)}/></Field><Button disabled={!tracking||!proof} onClick={()=>void sendDeposit()}>Enviar comprobante <ArrowRight size={14}/></Button></div>}</>:<div className="seller-status-callout"><b>Solicitud {statusLabel(app.status)}</b><span>Te notificaremos el resultado y cualquier corrección solicitada.</span></div>}</Card>}
  </div>
}
type DocumentMeta={id:string;tipoDocumento:string;nombreArchivo:string;sha256Hash:string;fechaExpiracion:string|null}
type ReviewApp = {
  id: string; userId: string; folio: string; role: string; status: string; name: string; email?: string | null
  rfc: string; curp: string; clabe?: string | null; depositReference: string | null; depositAmount: string | null
  depositProofSubmitted?: boolean; version: number; active: boolean; documents?: DocumentMeta[]
}
type ReviewDecision = 'DEVOLVER' | 'RECHAZAR' | 'VERIFICAR' | 'APROBAR'

function Reviews({ notify }: { notify: (s: string) => void }) {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<ReviewApp | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [reasonAction, setReasonAction] = useState<'DEVOLVER' | 'RECHAZAR' | null>(null)
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState('')
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null)
  const apps = useQuery({ queryKey: ['reviews'], queryFn: () => request<Page<ReviewApp>>('/reviews/applications?pageNumber=1&pageSize=100') })
  const details = useQuery({ queryKey: ['review-application', selected?.id], queryFn: () => request<ReviewApp>(`/reviews/applications/${selected?.id}`), enabled: !!selected })
  const kpis = useQuery({ queryKey: ['review-kpis'], queryFn: () => request<{ pending: number; active: number; rejected: number }>('/reviews/kpis') })
  const visibleApps = filterReviewApplications(apps.data?.entities ?? [], { search: searchFilter, role: roleFilter, status: statusFilter })
  const documents = details.data?.documents ?? EMPTY_REVIEW_DOCUMENTS
  useEffect(() => {
    if (!documents.length) { setActiveDocumentId(null); return }
    if (!activeDocumentId || !documents.some(doc => doc.id === activeDocumentId)) setActiveDocumentId(documents[0].id)
  }, [documents, activeDocumentId])
  const clearModal = () => { setSelected(null); setReasonAction(null); setReason(''); setFeedback(''); setActiveDocumentId(null) }
  const decide = useMutation({
    mutationFn: ({ id, version, decision, reason: decisionReason }: { id: string; version: number; decision: ReviewDecision; reason?: string }) =>
      request<ReviewApp>(`/reviews/applications/${id}/decision`, { method: 'PATCH', ifMatch: String(version), body: { decision, reason: decisionReason ?? null } }),
    onSuccess: (_data, variables) => {
      const message = variables.decision === 'DEVOLVER' ? 'La solicitud volvió al solicitante con el motivo registrado.'
        : variables.decision === 'RECHAZAR' ? 'El expediente fue rechazado y el motivo quedó registrado.' : 'El dictamen se guardó correctamente.'
      notify(message)
      clearModal()
      void qc.invalidateQueries({ queryKey: ['reviews'] })
      void qc.invalidateQueries({ queryKey: ['review-kpis'] })
    },
    onError: error => setFeedback(error instanceof Error ? error.message : 'No se pudo guardar el dictamen. Intenta de nuevo.'),
  })
  const reconcile = useMutation({
    mutationFn: (id: string) => request<ReviewApp>(`/reviews/applications/${id}/deposit-reconciliation`, { method: 'PATCH' }),
    onSuccess: () => {
      setFeedback('Depósito conciliado. El perfil quedó activo.')
      notify('Depósito conciliado y perfil activado.')
      void qc.invalidateQueries({ queryKey: ['review-application', selected?.id] })
      void qc.invalidateQueries({ queryKey: ['reviews'] })
      void qc.invalidateQueries({ queryKey: ['review-kpis'] })
    },
    onError: error => setFeedback(error instanceof Error ? error.message : 'No se pudo conciliar el depósito.'),
  })
  const saveExpiration = useMutation({
    mutationFn: ({ id, expiration }: { id: string; expiration: string | null }) => request<void>(`/reviews/documents/${id}/expiration`, { method: 'PATCH', body: { expiration } }),
    onSuccess: () => {
      setFeedback('La vigencia del documento se guardó.')
      void qc.invalidateQueries({ queryKey: ['review-application', selected?.id] })
    },
    onError: error => setFeedback(error instanceof Error ? error.message : 'No se pudo guardar la vigencia.'),
  })
  const openReview = (app: ReviewApp) => {
    setSelected(app)
    setReasonAction(null)
    setReason('')
    setFeedback('')
    setActiveDocumentId(null)
  }
  const confirmReasonDecision = () => {
    if (!selected || !details.data || !reasonAction || !reason.trim()) return
    decide.mutate({ id: selected.id, version: details.data.version, decision: reasonAction, reason: reason.trim() })
  }
  const statusLabel = (status: string) => ({
    ENVIADO: 'Enviado', EN_REVISION: 'En revisión', DEVUELTO_DATOS_FALTANTES: 'Correcciones solicitadas',
    APROBADO: 'Aprobado', VERIFICADO: 'Verificado', ACTIVO: 'Activo', RECHAZADO: 'Rechazado',
  }[status] ?? status.replaceAll('_', ' '))
  const statusTone = (status: string): 'red' | 'green' | 'amber' => status === 'RECHAZADO' ? 'red' : status === 'ACTIVO' ? 'green' : 'amber'
  const activeDocument = documents.find(doc => doc.id === activeDocumentId) ?? null
  const canReview = !!details.data && ['ENVIADO', 'EN_REVISION', 'DEVUELTO_DATOS_FALTANTES'].includes(details.data.status)
  const hasDepositProof = details.data?.depositProofSubmitted ?? documents.some(doc => doc.tipoDocumento === 'COMPROBANTE_DEPOSITO')
  const depositState = !details.data ? 'Cargando estado del depósito'
    : details.data.active ? 'Conciliado · perfil activo'
    : ['APROBADO', 'VERIFICADO'].includes(details.data.status) ? hasDepositProof ? 'Comprobante recibido · pendiente de conciliación' : 'Pendiente de comprobante'
    : details.data.depositReference ? 'Instrucciones de depósito emitidas' : 'Pendiente de dictamen'

  return <div className="internal-page">
    <PageTitle title="Solicitudes KYC / KYB" subtitle="Revisa los datos, consulta los documentos y registra un dictamen."/>
    <div className="kpi-grid compact-kpis">{[['Pendientes', kpis.data?.pending ?? '—'], ['Activos', kpis.data?.active ?? '—'], ['Rechazados', kpis.data?.rejected ?? '—'], ['Tiempo promedio', '1.4 días']].map(([title, value], index) => <Card className="kpi-card" key={title}><div className="kpi-top"><span>{title}</span><span className={`kpi-icon icon-${index}`}><Users size={17}/></span></div><b>{value}</b></Card>)}</div>
    <Card className="panel table-panel"><div className="panel-heading"><div><h3>Bandeja de revisión</h3><p>{visibleApps.length} expedientes en la bandeja</p></div><button className="filter-button" aria-expanded={showFilters} onClick={() => setShowFilters(open => !open)}><Search size={15}/> {showFilters ? 'Ocultar filtros' : 'Filtrar'}</button></div>
      {showFilters && <div className="review-filter-controls"><Input aria-label="Buscar por folio o solicitante" placeholder="Buscar por folio o solicitante" value={searchFilter} onChange={event => setSearchFilter(event.target.value)}/><select className="input" aria-label="Filtrar por perfil" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}><option value="">Todos los perfiles</option><option value="COMPRADOR">Comprador</option><option value="VENDEDOR">Vendedor</option></select><select className="input" aria-label="Filtrar por estado" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">Todos los estados</option><option value="ENVIADO">Enviado</option><option value="EN_REVISION">En revisión</option><option value="DEVUELTO_DATOS_FALTANTES">Correcciones solicitadas</option><option value="APROBADO">Aprobado</option><option value="VERIFICADO">Verificado</option><option value="ACTIVO">Activo</option><option value="RECHAZADO">Rechazado</option></select><button className="text-button" onClick={() => { setSearchFilter(''); setRoleFilter(''); setStatusFilter('') }}>Limpiar filtros</button></div>}
      <div className="table-scroll"><table><thead><tr><th>FOLIO</th><th>SOLICITANTE</th><th>PERFIL</th><th>ESTADO</th><th>DEPÓSITO</th><th/></tr></thead><tbody>{visibleApps.map(app => <tr key={app.id}><td className="mono">{app.folio}</td><td><b>{app.name}</b><small>{app.email ?? 'Correo disponible al abrir el expediente'}</small></td><td>{app.role === 'COMPRADOR' ? 'Comprador' : app.role === 'VENDEDOR' ? 'Vendedor' : app.role}</td><td><Badge tone={statusTone(app.status)}>{statusLabel(app.status)}</Badge></td><td>{app.depositAmount ? money(Number(app.depositAmount)) : 'Pendiente'}</td><td><button className="inline-link" onClick={() => openReview(app)}>Revisar <ArrowRight size={14}/></button></td></tr>)}{!visibleApps.length && <tr><td colSpan={6} className="empty-inline">No hay expedientes que coincidan con estos filtros.</td></tr>}</tbody></table></div>
    </Card>
    {selected && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) clearModal() }}><div className="modal review-modal review-modal-ready" role="dialog" aria-modal="true" aria-labelledby="review-title">
      <button className="modal-close" aria-label="Cerrar expediente" onClick={clearModal}><X/></button>
      <div className="review-header"><div><div className="review-overline">EXPEDIENTE · {details.data?.folio ?? selected.folio}</div><h2 id="review-title">{details.data?.name ?? selected.name}</h2><p>{details.data?.email ?? 'Cargando correo'} · {details.data?.role === 'VENDEDOR' ? 'Perfil vendedor' : 'Perfil comprador'} · Versión {details.data?.version ?? selected.version}</p></div><Badge tone={statusTone(details.data?.status ?? selected.status)}>{statusLabel(details.data?.status ?? selected.status)}</Badge></div>
      {details.isLoading ? <div className="review-loading">Cargando ficha y documentos…</div> : details.error ? <div className="review-feedback is-error">{details.error instanceof Error ? details.error.message : 'No se pudo cargar el expediente.'}</div> : details.data && <>
        <section className="review-check-grid" aria-label="Datos para cotejo">
          <div><small>CURP</small><b className="mono">{details.data.curp}</b></div>
          <div><small>RFC</small><b className="mono">{details.data.rfc}</b></div>
          <div><small>CLABE</small><b className="mono">{details.data.clabe || 'No registrada'}</b></div>
          <div className="review-deposit"><small>DEPÓSITO DE GARANTÍA</small><b>{details.data.depositAmount ? money(Number(details.data.depositAmount)) : 'Aún sin instrucciones'}</b><span>{details.data.depositReference ? `Referencia ${details.data.depositReference}` : 'Sin referencia'}</span><em>{depositState}</em>{!details.data.active && hasDepositProof && ['APROBADO', 'VERIFICADO'].includes(details.data.status) && <Button className="reconcile-button" disabled={reconcile.isPending} onClick={() => { setFeedback(''); reconcile.mutate(details.data!.id) }}>{reconcile.isPending ? 'Conciliando…' : 'Conciliar depósito'}</Button>}</div>
        </section>
        <div className="review-split review-workspace"><section className="doc-list review-documents"><div className="review-section-heading"><h3>Documentos</h3><span>{documents.length} {documents.length === 1 ? 'archivo' : 'archivos'}</span></div>
          {documents.map(doc => <ReviewDocumentCard key={doc.id} doc={doc} active={activeDocumentId === doc.id} saving={saveExpiration.isPending && saveExpiration.variables?.id === doc.id} onSelect={() => { setFeedback(''); setActiveDocumentId(doc.id) }} onSave={expiration => { setFeedback(''); saveExpiration.mutate({ id: doc.id, expiration }) }}/>) }
          {!documents.length && <div className="review-no-documents">Este expediente no tiene archivos adjuntos.</div>}
        </section>
        <ReviewDocumentViewer key={selected.id} doc={activeDocument} hasDocuments={documents.length > 0}/></div>
      </>}
      {feedback && <div className={`review-feedback ${feedback.startsWith('No se pudo') || feedback.includes('HTTP') ? 'is-error' : 'is-success'}`} role="status">{feedback}</div>}
      {details.data && <div className="review-actions">
        {reasonAction ? <div className="decision-reason-panel"><label htmlFor="review-reason">{reasonAction === 'DEVOLVER' ? 'Motivo de subsanación' : 'Motivo de rechazo'} <span>Obligatorio</span></label><textarea id="review-reason" maxLength={1000} rows={3} value={reason} onChange={event => setReason(event.target.value)} placeholder={reasonAction === 'DEVOLVER' ? 'Indica qué documento o dato debe corregirse.' : 'Explica por qué se rechaza el expediente.'}/><div className="decision-reason-footer"><small>{reason.length}/1000</small><button className="text-button review-cancel" onClick={() => { setReasonAction(null); setReason('') }}>Cancelar</button><Button variant={reasonAction === 'RECHAZAR' ? 'danger' : 'primary'} disabled={!reason.trim() || decide.isPending} onClick={confirmReasonDecision}>{decide.isPending ? 'Guardando…' : reasonAction === 'DEVOLVER' ? 'Confirmar subsanación' : 'Confirmar rechazo'}</Button></div></div> : canReview && <>
          <Button variant="secondary" onClick={() => { setFeedback(''); setReasonAction('DEVOLVER') }}>Solicitar subsanación</Button><Button variant="danger" onClick={() => { setFeedback(''); setReasonAction('RECHAZAR') }}>Rechazar</Button>
          <Button disabled={decide.isPending} onClick={() => decide.mutate({ id: selected.id, version: details.data!.version, decision: details.data!.role === 'COMPRADOR' ? 'VERIFICAR' : 'APROBAR' })}>{details.data.role === 'COMPRADOR' ? 'Verificar comprador' : 'Aprobar vendedor'} <Check size={15}/></Button>
        </>}
      </div>}
    </div></div>}
  </div>
}

const documentLabels: Record<string, string> = {
  IDENTIFICACION: 'Identificación oficial', COMPROBANTE_DOMICILIO: 'Comprobante de domicilio',
  CONSTANCIA_FISCAL: 'Constancia fiscal', ESTADO_CUENTA: 'Estado de cuenta',
  COMPROBANTE_DEPOSITO: 'Comprobante de depósito', DOCUMENTO_KYC: 'Documento de identidad',
}
const EMPTY_REVIEW_DOCUMENTS: DocumentMeta[] = []
function humanDocumentType(value: string) { return documentLabels[value] ?? value.replaceAll('_', ' ').toLowerCase().replace(/^./, letter => letter.toUpperCase()) }
function cleanDocumentName(value: string) { return value.replace(/^.*[\\/]/, '').replace(/[_]+/g, ' ').trim() }

function ReviewDocumentCard({ doc, active, saving, onSelect, onSave }: { doc: DocumentMeta; active: boolean; saving: boolean; onSelect: () => void; onSave: (expiration: string | null) => void }) {
  const [expiration, setExpiration] = useState(doc.fechaExpiracion ?? '')
  useEffect(() => setExpiration(doc.fechaExpiracion ?? ''), [doc.fechaExpiracion])
  const selectOnKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect() } }
  return <div className={`review-document-card ${active ? 'is-active' : ''}`} role="button" tabIndex={0} aria-pressed={active} onClick={onSelect} onKeyDown={selectOnKeyboard}>
    <div className="review-document-main"><FileCheck2 size={18}/><div className="review-document-copy"><b>{cleanDocumentName(doc.nombreArchivo)}</b><span>{humanDocumentType(doc.tipoDocumento)}</span></div><Badge tone={doc.fechaExpiracion ? 'amber' : 'green'}>{doc.fechaExpiracion ?? 'Sin expiración'}</Badge></div>
    <div className="review-expiration-control" onClick={event => event.stopPropagation()}><label htmlFor={`expiration-${doc.id}`}>Vigencia</label><input id={`expiration-${doc.id}`} type="date" value={expiration} onChange={event => setExpiration(event.target.value)}/><Button variant="secondary" disabled={saving || expiration === (doc.fechaExpiracion ?? '')} onClick={() => onSave(expiration || null)}>{saving ? 'Guardando…' : 'Guardar fecha'}</Button></div>
    <details className="review-hash-details" onClick={event => event.stopPropagation()}><summary>Ver huella del archivo</summary><code>SHA-256 · {doc.sha256Hash}</code></details>
  </div>
}

function ReviewDocumentViewer({ doc, hasDocuments }: { doc: DocumentMeta | null; hasDocuments: boolean }) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    if (!doc) { setUrl(null); setError(''); return }
    let cancelled = false
    let objectUrl: string | null = null
    setUrl(null); setError(''); setLoading(true); setZoom(1)
    void download(`/reviews/documents/${doc.id}/content`).then(blob => {
      objectUrl = URL.createObjectURL(blob)
      if (cancelled) URL.revokeObjectURL(objectUrl)
      else setUrl(objectUrl)
    }).catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : 'No se pudo cargar el documento.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [doc?.id])
  const isPdf = doc?.nombreArchivo.toLowerCase().endsWith('.pdf')
  const isImage = !!doc?.nombreArchivo.toLowerCase().match(/\.(png|jpe?g)$/)
  return <section className="doc-viewer review-preview" aria-label="Vista previa del documento">
    {doc ? <><div className="review-preview-toolbar"><div><b>{cleanDocumentName(doc.nombreArchivo)}</b><span>{humanDocumentType(doc.tipoDocumento)}</span></div>{url && <div className="review-preview-actions"><button title="Reducir zoom" aria-label="Reducir zoom" onClick={() => setZoom(value => Math.max(.6, value - .2))}><Minus size={15}/></button><span>{Math.round(zoom * 100)}%</span><button title="Aumentar zoom" aria-label="Aumentar zoom" onClick={() => setZoom(value => Math.min(2.4, value + .2))}><Plus size={15}/></button><button title="Abrir en otra pestaña" aria-label="Abrir en otra pestaña" onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}><ExternalLink size={15}/></button><a title="Descargar documento" aria-label="Descargar documento" href={url} download={cleanDocumentName(doc.nombreArchivo)}><DownloadIcon size={15}/></a></div>}</div>
      <div className="review-preview-canvas">{loading && <div className="review-preview-state">Cargando documento…</div>}{error && <div className="review-preview-state is-error">{error}</div>}{url && isPdf && <iframe title={cleanDocumentName(doc.nombreArchivo)} src={url} style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', width: `${100 / zoom}%`, height: `${100 / zoom}%` }} />}{url && isImage && <img src={url} alt={cleanDocumentName(doc.nombreArchivo)} style={{ transform: `scale(${zoom})` }} />}{url && !isPdf && !isImage && <div className="review-preview-state">No se puede mostrar este formato en la vista previa. Descarga el archivo para consultarlo.</div>}</div>
    </> : hasDocuments ? <div className="review-preview-state">Selecciona un documento para ver su contenido.</div> : <div className="review-preview-empty"><FileText size={36}/><b>Este expediente no tiene archivos</b><span>Los documentos aparecerán aquí cuando estén disponibles.</span></div>}
  </section>
}
function Units({role,notify}:{role:string;notify:(s:string)=>void}){const qc=useQueryClient();const [vin,setVin]=useState('');const [description,setDescription]=useState('');const [unit,setUnit]=useState('');const q=useQuery({queryKey:['vehicles'],queryFn:()=>request<Page<Record<string,unknown>>>(`${role==='VENDEDOR'?'/vehicles':'/reviews/units'}?pageNumber=1&pageSize=50`)});const reviewDetail=useQuery({queryKey:['review-unit',unit],queryFn:()=>request<{documents:DocumentMeta[]}>(`/reviews/units/${unit}`),enabled:!!unit&&role!=='VENDEDOR'});const catalogs=useQuery({queryKey:['catalogs'],queryFn:()=>request<Page<string>>('/catalogs/vehicles?pageNumber=1&pageSize=50')});const create=useMutation({mutationFn:()=>request('/vehicles',{method:'POST',body:{vin,description}}),onSuccess:()=>{notify('Unidad creada como borrador.');setVin('');setDescription('');void qc.invalidateQueries({queryKey:['vehicles']})},onError:e=>notify(e.message)});const act=async(path:string,method:string,body?:unknown)=>{try{await request(path,{method,body});notify('Cambios guardados.');void qc.invalidateQueries({queryKey:['vehicles']})}catch(e){notify(e instanceof Error?e.message:'Error')}};const records=q.data?.entities??[];const slots=['FRENTE','TRASERA','COSTADO_IZQ','COSTADO_DER','INTERIOR_DEL','INTERIOR_TRAS','TABLERO','MOTOR','BATERIA','LLANTA_1','LLANTA_2','LLANTA_3','LLANTA_4','NUMERO_SERIE'];return <div className="internal-page"><PageTitle title={role==='VENDEDOR'?'Gestión de unidades':'Revisión de unidades'} subtitle="Inventario, documentos y material fotográfico obligatorio."/><Card className="panel"><div className="panel-heading"><div><h3>{role==='VENDEDOR'?'Registrar una unidad':'Unidades en revisión'}</h3><p>El VIN se valida en el servidor y cada cambio conserva trazabilidad.</p></div><CarFront size={19}/></div>{role==='VENDEDOR'&&<div className="unit-create"><Field label="VIN (17 caracteres)"><Input className="mono" maxLength={17} value={vin} onChange={e=>setVin(e.target.value.toUpperCase())} placeholder="1HGBH41JXMN109186"/></Field><Field label="Descripción"><Input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Marca, modelo, año y condiciones"/></Field><Field label="Categoría"><select className="input"><option>Selecciona</option>{catalogs.data?.entities.map(c=><option key={c}>{c}</option>)}</select></Field><Button disabled={vin.length!==17||!description} onClick={()=>create.mutate()}>Crear borrador <ArrowRight size={14}/></Button></div>}<div className="table-scroll"><table><thead><tr><th>VIN</th><th>DESCRIPCIÓN</th><th>ESTADO</th><th>FOTOS</th><th/></tr></thead><tbody>{records.map((raw,i)=>{const v=raw as {id?:string;vin?:string;description?:string;status?:string;photos?:unknown[]};return <tr key={v.id??i}><td className="mono">{v.vin}</td><td>{v.description||'—'}</td><td><Badge tone={v.status==='APROBADO'?'green':v.status==='RECHAZADO'?'red':'amber'}>{statusLabel(v.status??'BORRADOR')}</Badge></td><td>{v.photos?.length??0} / 14</td><td>{role==='VENDEDOR'?<button className="inline-link" onClick={()=>setUnit(v.id??'')}>Completar expediente <ArrowRight size={13}/></button>:<><button className="inline-link" onClick={()=>setUnit(v.id??'')}>Ver documentos <ArrowRight size={13}/></button><Button variant="secondary" onClick={()=>void act(`/reviews/units/${v.id}/decision`,'PATCH',{approved:false})}>Devolver</Button> <Button onClick={()=>void act(`/reviews/units/${v.id}/decision`,'PATCH',{approved:true})}>Aprobar</Button></>}</td></tr>})}</tbody></table></div></Card>{unit&&<div className="modal-backdrop"><div className="modal unit-modal"><button className="modal-close" onClick={()=>setUnit('')}><X/></button><div className="eyebrow dark"><span/> EXPEDIENTE DE UNIDAD</div><h2>Documentos y fotografías</h2><p>Factura PDF y catorce fotografías obligatorias.</p>{role==='VENDEDOR'?<><Field label="Factura (PDF)"><Input type="file" accept="application/pdf" onChange={e=>{const f=e.target.files?.[0];if(f){const d=new FormData();d.append('file',f);void act(`/vehicles/${unit}/invoice`,'POST',d)}}}/></Field><div className="photo-matrix">{['Frontal','Trasera','Lateral izq.','Lateral der.','Frontal ¾ izq.','Frontal ¾ der.','Trasera ¾ izq.','Trasera ¾ der.','Interior frontal','Interior trasero','Tablero / odómetro','Motor','VIN visible','Daños / detalles'].map((label,i)=><label className="photo-slot" key={label}><span>{String(i+1).padStart(2,'0')}</span><b>{label}</b><small>Agregar foto</small><Input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f){const d=new FormData();d.append('file',f);void act(`/vehicles/${unit}/photos/${slots[i]}`,'PUT',d)}}}/></label>)}</div><Button className="full-width" onClick={()=>void act(`/vehicles/${unit}/submissions`,'POST')}>Enviar a revisión <ArrowRight size={15}/></Button></>:<div className="doc-list"><h3>Documentos de la unidad</h3>{reviewDetail.data?.documents.map(doc=><div className="doc-entry" key={doc.id}><FileCheck2 size={17}/><span><b>{doc.nombreArchivo}</b><small>{doc.tipoDocumento} · SHA-256 {doc.sha256Hash.slice(0,16)}…</small><a href="#documento" onClick={async e=>{e.preventDefault();try{const blob=await download(`/reviews/documents/${doc.id}/content`);const url=URL.createObjectURL(blob);window.open(url,"_blank","noopener");window.setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(err){notify(err instanceof Error?err.message:"No se pudo abrir el documento")}}}>Abrir visor autenticado</a></span></div>)}</div>}</div></div>}</div>}

function Treasury({notify}:{notify:(s:string)=>void}){const qc=useQueryClient();const q=useQuery({queryKey:['disbursements'],queryFn:()=>request<Page<Record<string,unknown>>>('/treasury/disbursements?pageNumber=1&pageSize=50')});const rows=q.data?.entities??[];const upload=async(id:string,file:File)=>{const d=new FormData();d.append('file',file);await request(`/treasury/disbursements/${id}/cfdi`,{method:'POST',body:d});notify('CFDI recibido.');void qc.invalidateQueries({queryKey:['disbursements']})};const release=async(id:string)=>{await request(`/treasury/disbursements/${id}/release`,{method:'POST',idempotent:true});notify('Dispersión liberada.');void qc.invalidateQueries({queryKey:['disbursements']})};return <div className="internal-page"><PageTitle title="Tesorería y dispersiones" subtitle="Control de CFDI, liberaciones y conciliación de pagos."/><div className="kpi-grid compact-kpis">{[['Pendientes CFDI',rows.filter(r=>r.status==='PENDIENTE_CFDI_VENDEDOR').length],['Listas',rows.filter(r=>r.status==='LISTA_PARA_DISPERSION').length],['Liberadas',rows.filter(r=>r.status==='LIBERADA').length],['Saldo operativo',money(0)]].map(([a,b],i)=><Card className="kpi-card" key={a}><div className="kpi-top"><span>{a}</span><span className={`kpi-icon icon-${i}`}><WalletCards size={17}/></span></div><b>{b}</b></Card>)}</div><Card className="panel table-panel"><div className="panel-heading"><div><h3>Dispersión de vendedores</h3><p>Estados con trazabilidad financiera.</p></div></div><div className="table-scroll"><table><thead><tr><th>ADJUDICACIÓN</th><th>MONTO NETO</th><th>ESTADO</th><th>CFDI</th><th>OPERACIÓN</th></tr></thead><tbody>{rows.map((raw,i)=>{const r=raw as {id?:string;awardId?:string;amount?:number;status?:string};return <tr key={r.id??i}><td className="mono">{r.awardId??r.id}</td><td className="mono">{money(r.amount)}</td><td><Badge tone={r.status==='LIBERADA'?'green':'amber'}>{statusLabel(r.status)}</Badge></td><td>{r.status==='PENDIENTE_CFDI_VENDEDOR'?<Input type="file" accept="application/pdf,.xml" onChange={e=>e.target.files?.[0]&&void upload(r.id??'',e.target.files[0]).catch(x=>notify(x.message))}> </Input>:<span className="muted">Recibido</span>}</td><td>{r.status==='LISTA_PARA_DISPERSION'&&<Button onClick={()=>void release(r.id??'').catch(e=>notify(e.message))}>Liberar <ArrowRight size={13}/></Button>}</td></tr>})}</tbody></table>{!rows.length&&<div className="empty-inline">No hay dispersiones en la bandeja.</div>}</div></Card></div>}

function Ledger(){const q=useQuery({queryKey:['ledger'],queryFn:()=>request<Page<Record<string,unknown>>>('/treasury/ledger?pageNumber=1&pageSize=50')});return <div className="internal-page"><PageTitle title="Libro mayor" subtitle="Movimientos por cuenta y evento financiero."/><Card className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>FECHA</th><th>CUENTA</th><th>CONCEPTO</th><th>REFERENCIA</th><th>MONTO</th></tr></thead><tbody>{q.data?.entities.map((raw,i)=>{const r=raw as Record<string,unknown>;return <tr key={String(r.id??i)}><td>{String(r.createdAt??'—')}</td><td><Badge>{String(r.account??'OPERATIVA')}</Badge></td><td>{String(r.eventType??r.concept??'Movimiento')}</td><td className="mono">{String(r.awardId??'—')}</td><td className="mono">{money(Number(r.amount??0))}</td></tr>})}</tbody></table></div></Card></div>}
function Deliveries({notify}:{notify:(s:string)=>void}){const q=useQuery({queryKey:['awards'],queryFn:()=>request<Page<Record<string,unknown>>>('/awards?pageNumber=1&pageSize=50')});const act=async(id:string,step:string)=>{try{await request(`/deliveries/${id}/${step}`,{method:'POST'});notify(step==='check-in'?'Check-in registrado.':'Entrega confirmada.');void q.refetch()}catch(e){notify(e instanceof Error?e.message:'No se pudo actualizar')}};return <div className="internal-page"><PageTitle title="Patio y entregas" subtitle="Checklist de ingreso, resguardo y entrega de unidades adjudicadas."/><Card className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>ADJUDICACIÓN</th><th>LOTE</th><th>ESTADO</th><th>CHECKLIST</th></tr></thead><tbody>{q.data?.entities.map((raw,i)=>{const a=raw as {id?:string;lotId?:string;status?:string};return <tr key={a.id??i}><td className="mono">{a.id}</td><td className="mono">{a.lotId}</td><td><Badge>{statusLabel(a.status)}</Badge></td><td><Button variant="secondary" onClick={()=>void act(a.id??'','check-in')}>Check-in</Button> <Button onClick={()=>void act(a.id??'','handover')}>Handover</Button></td></tr>})}</tbody></table></div></Card></div>}
function Settings({notify}:{notify:(s:string)=>void}){const q=useQuery({queryKey:['settings'],queryFn:()=>request<Record<string,string>>('/admin/settings')});const [values,setValues]=useState<Record<string,string>>({});useEffect(()=>{if(q.data)setValues(q.data)},[q.data]);const save=useMutation({mutationFn:()=>request('/admin/settings',{method:'PATCH',body:values}),onSuccess:()=>notify('Configuración guardada.'),onError:e=>notify(e instanceof Error?e.message:'Error')});return <div className="internal-page"><PageTitle title="Configuración global" subtitle="Parámetros operativos de la plataforma SUBASTA."/><Card className="panel settings-panel"><div className="panel-heading"><div><h3>Parámetros del sistema</h3><p>Claves y valores de operación.</p></div></div>{Object.entries(values).map(([key,value])=><Field key={key} label={key}><Input value={value} onChange={e=>setValues({...values,[key]:e.target.value})}/></Field>)}<Button onClick={()=>save.mutate()}>Guardar configuración <Check size={15}/></Button></Card><UsersPage notify={notify}/></div>}
function UsersPage({notify}:{notify:(s:string)=>void}){const qc=useQueryClient();const q=useQuery({queryKey:['users'],queryFn:()=>request<Page<{id:string;email:string;role:string;status:string;active:boolean}>>('/users?pageNumber=1&pageSize=50')});const [email,setEmail]=useState('');const [role,setRole]=useState('MODERADOR');const [password,setPassword]=useState('');const create=useMutation({mutationFn:()=>request('/users/staff',{method:'POST',body:{email,password,role}}),onSuccess:()=>{notify('Usuario interno creado.');setEmail('');setPassword('');void qc.invalidateQueries({queryKey:['users']})},onError:e=>notify(e.message)});return <div className="staff-section"><PageTitle title="Gestión de staff" subtitle="Administración de perfiles y niveles de acceso."/><Card className="panel"><div className="panel-heading"><div><h3>Crear usuario interno</h3><p>Contraseña mínima de 12 caracteres.</p></div></div><div className="unit-create"><Field label="Correo"><Input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></Field><Field label="Contraseña temporal"><Input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></Field><Field label="Rol"><select className="input" value={role} onChange={e=>setRole(e.target.value)}>{['CONTROLER','MODERADOR','OPERADOR_SUBASTA','CONTADOR','RESGUARDO'].map(r=><option key={r}>{r}</option>)}</select></Field><Button disabled={!z.email().safeParse(email).success||password.length<12} onClick={()=>create.mutate()}>Crear acceso <ArrowRight size={14}/></Button></div><div className="table-scroll"><table><thead><tr><th>USUARIO</th><th>ROL</th><th>ESTADO</th></tr></thead><tbody>{q.data?.entities.map(u=><tr key={u.id}><td>{u.email}</td><td>{statusLabel(u.role)}</td><td><Badge tone={u.active?'green':'red'}>{statusLabel(u.status)}</Badge></td></tr>)}</tbody></table></div></Card></div>}
function Awards({notify}:{notify:(s:string)=>void}){const q=useQuery({queryKey:['awards'],queryFn:()=>request<Page<Record<string,unknown>>>('/awards?pageNumber=1&pageSize=50')});const pay=async(id:string)=>{try{const result=await request<{id:string}>(`/awards/${id}/payments`,{method:'POST',idempotent:true});notify(`Pago iniciado: ${result.id}`);await q.refetch()}catch(e){notify(e instanceof Error?e.message:'No se pudo iniciar el pago')}};return <div className="internal-page"><PageTitle title="Mis adjudicaciones" subtitle="Consulta tus adjudicaciones, documentos y pagos pendientes."/><Card className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>LOTE</th><th>ESTADO</th><th>PRECIO MARTILLO</th><th>TOTAL COMPRADOR</th><th/></tr></thead><tbody>{q.data?.entities.map((raw,i)=>{const a=raw as {id?:string;lotId?:string;status?:string;hammerPrice?:number;buyerTotal?:number};return <tr key={a.id??i}><td className="mono">{a.lotId}</td><td><Badge>{statusLabel(a.status)}</Badge></td><td>{money(a.hammerPrice)}</td><td>{money(a.buyerTotal)}</td><td>{a.status==='PENDIENTE_PAGO'&&<Button onClick={()=>void pay(a.id??'')}>Pagar ahora <ArrowRight size={13}/></Button>}</td></tr>})}</tbody></table></div></Card></div>}

function Dashboard({role,lots,auctions,onLot,notify}:{role:string;lots:Lot[];auctions:Auction[];onLot:(lot:Lot)=>void;notify:(s:string)=>void}){const buyer=role==='COMPRADOR';const vendor=role==='VENDEDOR';const staff=['CONTROLER','MODERADOR','ADMINISTRADOR'].includes(role);const reviewStats=useQuery({queryKey:['review-kpis'],queryFn:()=>request<{pending:number;active:number;rejected:number}>('/reviews/kpis'),enabled:staff});const reviewUnits=useQuery({queryKey:['review-units'],queryFn:()=>request<Page<Record<string,unknown>>>('/reviews/units?pageNumber=1&pageSize=25'),enabled:staff});const users=useQuery({queryKey:['users'],queryFn:()=>request<Page<{id:string;email:string;role:string;status:string;active:boolean}>>('/users?pageNumber=1&pageSize=25'),enabled:role==='ADMINISTRADOR'});const ownVehicles=useQuery({queryKey:['vehicles'],queryFn:()=>request<Page<Record<string,unknown>>>('/vehicles?pageNumber=1&pageSize=50'),enabled:vendor});const awards=useQuery({queryKey:['awards'],queryFn:()=>request<Page<Record<string,unknown>>>('/awards?pageNumber=1&pageSize=50'),enabled:buyer});return <div className="internal-page"><div className="welcome-banner"><div><div className="eyebrow"><span/> SÁBADO, 12 DE DICIEMBRE DE 2026</div><h1>Buen día. {buyer?'¿Listo para encontrar tu próximo vehículo?':vendor?'Tu inventario está bajo control.':'Aquí tienes el estado de la operación.'}</h1><p>Este es el resumen de actividad de tu espacio SUBASTA.</p></div><div className="welcome-art"><div className="welcome-ring"/><Gavel size={51}/></div></div><div className="kpi-grid">{(buyer?[['Adjudicaciones activas',String(awards.data?.entities.filter(a=>a.status==='PENDIENTE_PAGO').length??'—'),'Según tus adjudicaciones'],['Ofertas realizadas','—','Dato no disponible'],['Unidades disponibles',String(lots.length),'Para ti hoy'],['Estado de cuenta','Activo','Perfil de acceso']]:vendor?[['Unidades publicadas',String(ownVehicles.data?.total??'—'),'En tu inventario'],['En revisión',String(ownVehicles.data?.entities.filter(v=>v.status==='EN_REVISION').length??'—'),'Estado del inventario'],['Ventas cerradas','—','Dato no disponible'],['Próxima liquidación','—','Sin pagos pendientes']]:[['Solicitudes pendientes',String(reviewStats.data?.pending??'—'),'Bandeja de cumplimiento'],['Usuarios activos',String(users.data?.total??'—'),role==='ADMINISTRADOR'?'Cuentas registradas':'Dato no disponible'],['Subastas en curso',String(auctions.filter(a=>a.status==='EN_CURSO').length),'Operación en vivo'],['Unidades en revisión',String(reviewUnits.data?.total??'—'),'Bandeja de inventario']]).map(([title,value,meta],i)=><Card className="kpi-card" key={title}><div className="kpi-top"><span>{title}</span><span className={`kpi-icon icon-${i}`}><Activity size={17}/></span></div><b>{value}</b><small>{meta}</small></Card>)}</div><div className="dashboard-columns"><Card className="panel"><div className="panel-heading"><div><h3>{buyer?'Subastas destacadas':vendor?'Mis unidades recientes':'Actividad reciente'}</h3><p>{buyer?'Oportunidades verificadas para ti.':'Resumen de lo que requiere atención.'}</p></div><button className="inline-link" onClick={()=>notify('Abre una sección desde la navegación lateral.')}>Ver todo <ArrowRight size={14}/></button></div>{buyer?lots.slice(0,3).map((l,i)=><button className="compact-lot" key={l.id} onClick={()=>onLot(l)}><div className={`mini-car image-${i%4}`}/><div><b>{[`Unidad ${l.unitId.slice(0,8)}`,`Unidad ${l.unitId.slice(0,8)}`,`Unidad ${l.unitId.slice(0,8)}`][i%3]}</b><small>Expediente disponible · {statusLabel(l.status)}</small></div><strong className="mono">{money(l.currentBid??l.startingPrice)}</strong><ChevronRight size={15}/></button>):<div className="empty-inline">La API no ofrece un feed de actividad reciente.</div>}</Card><Card className="panel"><div className="panel-heading"><div><h3>Próximos cierres</h3><p>Subastas activas y próximas a cerrar.</p></div><Clock3 size={17}/></div>{auctions.slice(0,3).map(a=><div className="auction-row" key={a.id}><div className="auction-date"><b>{new Date(a.closesAt).getDate()}</b><small>{new Date(a.closesAt).toLocaleString('es-MX',{month:'short'}).toUpperCase()}</small></div><div><b>{a.name}</b><small>{statusLabel(a.status)} · {date(a.closesAt)}</small></div><Badge tone={a.status==='EN_CURSO'?'green':'amber'}>{a.status==='EN_CURSO'?'EN VIVO':'PRÓXIMA'}</Badge></div>)}{!auctions.length&&<div className="empty-inline">No hay cierres próximos.</div>}<div className="panel-quick"><div className="quick-icon"><ShieldCheck size={19}/></div><div><b>Centro de confianza</b><small>Conoce cómo protegemos cada operación.</small></div><ChevronRight size={16}/></div></Card></div>{buyer&&<Card className="kyc-callout"><div className="callout-symbol"><ShieldCheck/></div><div><b>Completa tu perfil para participar</b><p>Verifica tu identidad y asegura el acceso a todas las subastas.</p></div><Button onClick={()=>notify('Abre la sección de onboarding desde Mi solicitud.')}>Completar verificación <ArrowRight size={15}/></Button></Card>}</div>}
