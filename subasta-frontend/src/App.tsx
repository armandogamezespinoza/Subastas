import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { getSession, request, setSession, type Session } from './api/client'
import { Sidebar, Topbar } from './components/layout'
import { AuthFlowModal, LoginModal } from './features/auth'
import { OnboardingPortal, SellerUpgradePortal } from './features/onboarding'
import { ReviewsPage } from './features/reviews'
import { AwardsPage, ExploreLotsPage, LotModal, LotRoom, PublicCatalog } from './features/auctions'
import {
  DashboardPage,
  DeliveriesPage,
  LedgerPage,
  SettingsPage,
  TreasuryPage,
  UnitsPage,
  UsersPage,
} from './features/admin'
import { navFor, type Auction, type Lot, type Me, type Onboarding, type Page } from './lib/format'
import { cn } from './lib/utils'

export default function App() {
  const [session, sessionUpdate] = useState<Session | null>(() => getSession())
  const [me, setMe] = useState<Me | null>(null)
  const [page, setPage] = useState('Explorar lotes')
  const [authMode, setAuthMode] = useState<'login' | 'recover' | 'onboarding'>('login')
  const [showAuth, setShowAuth] = useState(false)
  const [activeLot, setActiveLot] = useState<Lot | null>(null)
  const [toast, setToast] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)

  const lots = useQuery({
    queryKey: ['lots'],
    queryFn: () => request<Page<Lot>>('/lots?pageNumber=1&pageSize=24'),
  })
  const auctions = useQuery({
    queryKey: ['auctions'],
    queryFn: () => request<Page<Auction>>('/auctions?pageNumber=1&pageSize=25'),
  })
  const reviewStats = useQuery({
    queryKey: ['review-kpis'],
    queryFn: () => request<{ pending: number; active: number; rejected: number }>('/reviews/kpis'),
    enabled: !!session && ['CONTROLER', 'ADMINISTRADOR', 'MODERADOR'].includes(me?.role ?? ''),
  })
  const sellerProfile = useQuery({
    queryKey: ['seller-profile'],
    queryFn: () => request<Onboarding>('/onboarding/me/seller'),
    enabled: !!session && me?.role === 'COMPRADOR',
    retry: false,
  })

  useEffect(() => {
    if (!session) return
    request<Me>('/users/me')
      .then(user => {
        setMe(user)
        setPage(navFor[user.role]?.[0] ?? 'Resumen')
      })
      .catch(() => {
        setSession(null)
        sessionUpdate(null)
      })
  }, [session])

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3600)
  }

  const onLogout = async () => {
    try {
      await request('/auth/tokens/current', { method: 'DELETE' })
    } catch {
      /* local logout still clears the expired session */
    }
    setSession(null)
    sessionUpdate(null)
    setMe(null)
    setActiveLot(null)
    setPage('Explorar lotes')
  }

  const nav = me
    ? me.role === 'COMPRADOR' && sellerProfile.data?.active
      ? [...(navFor[me.role] ?? []), 'Mis unidades']
      : navFor[me.role] ?? ['Resumen']
    : ['Explorar lotes', 'Cómo funciona']

  const openLogin = () => {
    setAuthMode('login')
    setShowAuth(true)
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {me && (
        <Sidebar
          me={me}
          nav={nav}
          page={page}
          pendingReviewsCount={reviewStats.data?.pending}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          onSelectPage={nextPage => {
            setPage(nextPage)
            setActiveLot(null)
            setMobileOpen(false)
          }}
          onLogout={() => void onLogout()}
        />
      )}

      <main className={cn('min-h-screen', me && 'lg:pl-60')}>
        <Topbar
          me={me}
          page={page}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenLogin={openLogin}
        />

        {me ? (
          <div className="mx-auto max-w-7xl p-5 lg:p-8">
            {activeLot ? (
              <LotRoom lot={activeLot} notify={notify} onBack={() => setActiveLot(null)} />
            ) : (
              <RoleRouter
                page={page}
                role={me.role}
                lots={lots.data?.entities ?? []}
                auctions={auctions.data?.entities ?? []}
                onLot={setActiveLot}
                onNavigate={setPage}
                notify={notify}
              />
            )}
          </div>
        ) : (
          <PublicCatalog
            lots={lots.data?.entities ?? []}
            auctions={auctions.data?.entities ?? []}
            loading={lots.isLoading}
            onLot={setActiveLot}
            onLogin={openLogin}
          />
        )}
      </main>

      {activeLot && !me && (
        <LotModal lot={activeLot} onClose={() => setActiveLot(null)} onLogin={openLogin} />
      )}

      {showAuth &&
        (authMode === 'login' ? (
          <LoginModal
            onClose={() => setShowAuth(false)}
            onSuccess={value => {
              setSession(value)
              sessionUpdate(value)
              setShowAuth(false)
            }}
            onRecover={() => setAuthMode('recover')}
            onOnboarding={() => setAuthMode('onboarding')}
          />
        ) : (
          <AuthFlowModal
            mode={authMode}
            onClose={() => setAuthMode('login')}
            notify={notify}
          />
        ))}

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-[#e5e5ea] bg-[#1d1d1f] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
          >
            <Check className="h-4 w-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}
    </div>
  )
}

function RoleRouter({
  page,
  role,
  lots,
  auctions,
  onLot,
  onNavigate,
  notify,
}: {
  page: string
  role: string
  lots: Lot[]
  auctions: Auction[]
  onLot: (lot: Lot) => void
  onNavigate: (page: string) => void
  notify: (message: string) => void
}) {
  if (page.includes('Explorar')) return <ExploreLotsPage lots={lots} onLot={onLot} />
  if (page.includes('Solicitudes')) return <ReviewsPage notify={notify} />
  if (page === 'Vender mi auto') return <SellerUpgradePortal notify={notify} />
  if (page.includes('Mi solicitud')) return <OnboardingPortal notify={notify} />
  if (page.includes('unidades')) {
    return <UnitsPage role={role === 'COMPRADOR' ? 'VENDEDOR' : role} notify={notify} />
  }
  if (page.includes('Dispersiones') || page.includes('Tesorería')) {
    return <TreasuryPage notify={notify} />
  }
  if (page.includes('mayor')) return <LedgerPage />
  if (page.includes('Entrega')) return <DeliveriesPage notify={notify} />
  if (page.includes('Configuración')) return <SettingsPage notify={notify} />
  if (page.includes('Usuarios')) return <UsersPage notify={notify} />
  if (page.includes('adjudicaciones')) return <AwardsPage notify={notify} />

  return (
    <DashboardPage
      role={role}
      lots={lots}
      auctions={auctions}
      onLot={onLot}
      onNavigate={onNavigate}
    />
  )
}
