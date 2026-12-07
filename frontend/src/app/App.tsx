import { Suspense, useEffect } from 'react'
import { Navigate, useRoutes } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store'
import { authMeResponseSchema, type SessionUser } from '@/features/auth/schemas'
import { ApiError, configureHttp, request } from '@/shared/api/http'
import { configureRequestCache } from '@/shared/api/requestCache'
import { startSyncTriggers } from '@/features/sync/service'
import { AppLayout } from './AppLayout'
import { ToastProvider } from '@/shared/components/ui/Toast'
import { APP_PATHS, APP_ROUTES, type AppRoute } from '@/config/routes'

/** Sambungkan store auth ke http sekali — hindari impor melingkar api→store. */
function connectHttpToStore(): void {
  configureHttp({
    onUnauthorized: () => {
      void useAuthStore.getState().logout({ force: true })
    },
    isAuthRequest: (url) => url.includes('/auth/'),
  })
}

connectHttpToStore()
configureRequestCache(() => useAuthStore.getState().user?.id ?? null)

export function App(): React.ReactElement {
  const { hydrate, isReady, user, isAuthenticated, setSession, logout } = useAuthStore()
  const routeElement = useRoutes(
    APP_ROUTES.map((route) => ({
      path: route.path,
      element: <RouteView route={route} />,
    })),
  )

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    if (!isReady || !isAuthenticated) return
    const cancelled = { value: false }
    void (async () => {
      try {
        const me = await request({ method: 'GET', url: '/auth/me' }, authMeResponseSchema)
        if (cancelled.value) return
        const current = useAuthStore.getState().user
        const updatedUser: SessionUser = {
          id: me.id,
          email: me.email,
          fullName: me.fullName ?? current?.fullName ?? '',
          status: me.status ?? current?.status ?? '',
          roles: me.roles,
        }
        setSession(updatedUser)
      } catch (error: unknown) {
        if (cancelled.value) return
        if (error instanceof ApiError && error.status === 401) {
          await logout({ force: true })
        }
        // Network/offline/5xx: pertahankan session cached + Dexie; coba lagi saat reconnect/restart.
      }
    })()
    return () => {
      cancelled.value = true
    }
  }, [isReady, isAuthenticated, setSession, logout])

  useEffect(() => {
    // Pemicu sinkron: start app, event online, interval 1 menit (playbook OFFLINE/PWA).
    if (!isReady || !isAuthenticated) return
    return startSyncTriggers()
  }, [isReady, isAuthenticated, user])

  if (!isReady) {
    return <div className="min-h-dvh bg-surface" aria-busy="true" />
  }

  return (
    <ToastProvider>
      <Suspense fallback={<div className="p-4 text-center">Memuat halaman...</div>}>
        {routeElement}
      </Suspense>
    </ToastProvider>
  )
}

function RouteView({ route }: { route: AppRoute }): React.ReactElement {
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  if (route.public === true) {
    return !isAuthenticated ? route.element : <Navigate to={APP_PATHS.home} replace />
  }
  if (!isAuthenticated) return <Navigate to={APP_PATHS.login} replace />
  if (route.requiredRole !== undefined && !user?.roles.includes(route.requiredRole)) {
    return <Navigate to={APP_PATHS.home} replace />
  }

  return <AppLayout>{route.element}</AppLayout>
}
