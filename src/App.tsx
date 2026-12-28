import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AuthProvider } from '@/app/auth'
import { persistQueryCache } from '@/app/queryCache'
import { ToastProvider } from '@/app/toast'
import { AppShell } from '@/components/layout/AppShell'
import { LoginScreen } from '@/features/auth/LoginScreen'
import { SkeletonCard } from '@/components/ui/Feedback'
import { TrackerScreen } from '@/features/tracker/TrackerScreen'

// Everything but the list loads on first visit (own chunks): the app opens fast on the phone.
const SettingsScreen = lazy(() => import('@/features/settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen })))
const HiddenStudyScreen = lazy(() => import('@/features/tracker/HiddenStudyScreen').then((m) => ({ default: m.HiddenStudyScreen })))
const AdmissionScreen = lazy(() => import('@/features/admission/AdmissionScreen').then((m) => ({ default: m.AdmissionScreen })))
const ItemScreen = lazy(() => import('@/features/items/ItemScreen').then((m) => ({ default: m.ItemScreen })))

function Lazy({ page: Page }: { page: LazyExoticComponent<ComponentType> }) {
  return (
    <Suspense fallback={<SkeletonCard className="mt-8" />}>
      <Page />
    </Suspense>
  )
}

const queryClient = new QueryClient({
  defaultOptions: {
    // gcTime: keep data for the offline cache (persisted to IndexedDB, restored at start)
    queries: { staleTime: 30_000, gcTime: 24 * 3_600_000, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1 },
    // mutations run offline too: writes go to the offline queue instead of waiting paused in memory
    mutations: { networkMode: 'always' },
  },
})
persistQueryCache(queryClient)

const router = createBrowserRouter([
  { path: '/login', element: <LoginScreen /> },
  {
    element: <AppShell />,
    children: [
      { index: true, element: <TrackerScreen /> },
      { path: 'item/:id', element: <Lazy page={ItemScreen} /> },
      { path: 'admission', element: <Lazy page={AdmissionScreen} /> },
      { path: 'settings', element: <Lazy page={SettingsScreen} /> },
      { path: 'settings/hidden', element: <Lazy page={HiddenStudyScreen} /> },
      // old addresses (/money, /study/tests …) lead to the list
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
