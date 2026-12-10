// ============ Точка входа приложения ============

import { Component, type ErrorInfo, type ReactNode } from 'react';
// HashRouter: SPA-маршруты работают на любом статическом хостинге
// (GitHub Pages, Netlify, Vercel и т. п.) без настройки сервера.
import { HashRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/Home';
import { WizardPage } from './pages/Wizard';
import { PlansPage } from './pages/Plans';
import { PlanDetailPage } from './pages/PlanDetail';
import { RecipesPage } from './pages/Recipes';
import { RecipeDetailPage } from './pages/RecipeDetail';
import { ShoppingPage } from './pages/Shopping';
import { StoresPage } from './pages/Magnit';
import { DeliveryPage } from './pages/Delivery';
import { ProfilePage } from './pages/Profile';
import { NotFoundPage } from './pages/NotFound';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[app] error:', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-cream-50 p-6">
          <div className="card max-w-md p-8 text-center">
            <div className="text-5xl">😵</div>
            <h1 className="mt-4 font-display text-2xl font-semibold text-ink-900">Что-то пошло не так</h1>
            <p className="mt-2 text-sm font-medium text-ink-500">{this.state.error.message}</p>
            <button type="button" className="btn-primary mt-6" onClick={() => window.location.reload()}>
              Перезагрузить страницу
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/wizard" element={<WizardPage />} />
            <Route path="/plans" element={<PlansPage />} />
            <Route path="/plans/:id" element={<PlanDetailPage />} />
            <Route path="/recipes" element={<RecipesPage />} />
            <Route path="/recipes/:id" element={<RecipeDetailPage />} />
            <Route path="/shopping" element={<ShoppingPage />} />
            <Route path="/stores" element={<StoresPage />} />
            <Route path="/delivery" element={<DeliveryPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </HashRouter>
    </ErrorBoundary>
  );
}
