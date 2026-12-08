import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <div className="animate-float text-7xl">🥣</div>
      <h1 className="mt-6 font-display text-4xl font-semibold text-ink-900">Страница не найдена</h1>
      <p className="mt-3 max-w-md text-sm font-medium text-ink-500">
        Похоже, это блюдо ещё не добавлено в меню. Вернитесь на главную или создайте новый план питания.
      </p>
      <div className="mt-8 flex gap-3">
        <Link to="/" className="btn-primary">
          На главную
        </Link>
        <Link to="/wizard" className="btn-outline">
          Создать меню
        </Link>
      </div>
    </div>
  );
}
