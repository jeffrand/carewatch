import { useCallback, useEffect, useState } from 'react';
import type { AuthSessionPayload, PortfolioOverviewPayload } from '../shared/types';
import { apiRequest, setStoredSessionToken } from './lib/api';
import { buildRouteUrl, detectCurrentRoute, type AppRoute } from './lib/paths';
import { AuthView } from './components/AuthView';
import { Sidebar } from './components/Sidebar';
import { PortfolioView } from './components/PortfolioView';
import { BillingView } from './components/BillingView';
import { IncidentsAlertsView } from './components/IncidentsAlertsView';
import { StagePlaceholderView } from './components/StagePlaceholderView';

export function App() {
  const [auth, setAuth] = useState<AuthSessionPayload | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioOverviewPayload | null>(null);
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState<AppRoute>(() => detectCurrentRoute());

  const loadPortfolio = useCallback(async () => {
    const data = await apiRequest<PortfolioOverviewPayload>('portfolio');
    setPortfolio(data);
    setAuth((prev) =>
      prev
        ? {
            ...prev,
            agency: data.agency,
            branding: data.branding,
            subscription: data.subscription,
          }
        : prev,
    );
  }, []);

  const checkSession = useCallback(async () => {
    setBooting(true);
    try {
      const me = await apiRequest<AuthSessionPayload>('auth/me');
      if (me.sessionToken) {
        setStoredSessionToken(me.sessionToken);
      }
      setAuth(me);
      await loadPortfolio();
    } catch {
      setAuth(null);
      setPortfolio(null);
    } finally {
      setBooting(false);
    }
  }, [loadPortfolio]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(detectCurrentRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigate(nextRoute: AppRoute) {
    setRoute(nextRoute);
    const targetUrl = buildRouteUrl(nextRoute);
    try {
      window.history.pushState({}, '', targetUrl);
    } catch {
      // Fallback safely if history pushState is restricted
    }
  }

  async function handleAuthenticated(payload: AuthSessionPayload) {
    if (payload.sessionToken) {
      setStoredSessionToken(payload.sessionToken);
    }
    setAuth(payload);
    await loadPortfolio();
    navigate('portfolio');
  }

  async function handleLogout() {
    try {
      await apiRequest('auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    setStoredSessionToken(null);
    setAuth(null);
    setPortfolio(null);
    navigate('portfolio');
  }

  if (booting) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--cw-text-secondary)',
          fontWeight: 600,
        }}
      >
        Loading CareWatch Agency Portal...
      </div>
    );
  }

  if (!auth) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="cw-shell">
      <Sidebar
        route={route}
        onNavigate={navigate}
        user={auth.user}
        agency={auth.agency}
        branding={auth.branding}
        subscription={auth.subscription}
        sitesCount={portfolio?.stats.totalSites ?? 0}
        visualWarningsCount={portfolio?.stats.visualWarningsCount ?? 0}
        onLogout={handleLogout}
      />

      <main className="cw-main">
        {route === 'portfolio' && portfolio && (
          <PortfolioView
            portfolio={portfolio}
            onRefresh={loadPortfolio}
            onNavigateBilling={() => navigate('billing')}
          />
        )}

        {route === 'incidents' && portfolio && (
          <IncidentsAlertsView portfolio={portfolio} />
        )}

        {route === 'billing' && (
          <BillingView onSubscriptionUpdated={loadPortfolio} />
        )}

        {route === 'checks' && (
          <StagePlaceholderView
            stage={2}
            branding={auth.branding}
            onBackToPortfolio={() => navigate('portfolio')}
          />
        )}

        {route === 'branding' && (
          <StagePlaceholderView
            stage={3}
            branding={auth.branding}
            onBackToPortfolio={() => navigate('portfolio')}
          />
        )}
      </main>
    </div>
  );
}
