// ============ Мои планы питания ============

import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Copy, Plus, Trash2, Users } from 'lucide-react';
import { useAppStore } from '../lib/store';
import { Badge, Button, Card, EmptyState, SectionHeader } from '../components/ui';
import { fmtDate, plural, uid, datePlusDays } from '../lib/format';
import type { MealPlan } from '../lib/types';

export function PlansPage() {
  const plans = useAppStore((s) => s.plans);
  const deletePlan = useAppStore((s) => s.deletePlan);
  const duplicatePlan = useAppStore((s) => s.duplicatePlan);
  const pushToast = useAppStore((s) => s.pushToast);
  const navigate = useNavigate();

  const handleRepeat = (id: string) => {
    const clone = duplicatePlan(id);
    if (clone) {
      pushToast('success', 'План повторён — даты сдвинуты вперёд');
      navigate(`/plans/${clone.id}`);
    }
  };

  const lastConfirmed = plans.find((p) => p.status === 'confirmed');

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionHeader
        title="Моё меню"
        subtitle="Сохранённые планы питания: открывайте, повторяйте недели и создавайте новые"
        right={
          <Link to="/wizard" className="btn-primary">
            <Plus size={16} /> Новое меню
          </Link>
        }
      />

      {lastConfirmed && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 border-brand-200 bg-brand-50/60 p-5">
          <div className="flex items-center gap-4">
            <span className="text-3xl">🔁</span>
            <div>
              <p className="font-display text-lg font-semibold text-ink-900">Повторить прошлую неделю</p>
              <p className="text-sm font-semibold text-ink-500">
                «{lastConfirmed.title}» — меню и список покупок будут созданы заново со свежими датами
              </p>
            </div>
          </div>
          <Button variant="soft" onClick={() => handleRepeat(lastConfirmed.id)}>
            <Copy size={15} /> Повторить
          </Button>
        </Card>
      )}

      {plans.length === 0 ? (
        <EmptyState
          emoji="📅"
          title="Планов пока нет"
          text="Создайте первое меню: выберите кухню, исключения и цели — ИИ подготовит три варианта."
          action={
            <Link to="/wizard" className="btn-primary">
              <Plus size={16} /> Составить меню
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {plans.map((plan, i) => (
            <PlanCard key={plan.id} plan={plan} index={i} onDelete={() => deletePlan(plan.id)} onRepeat={() => handleRepeat(plan.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function PlanCard({ plan, index, onDelete, onRepeat }: { plan: MealPlan; index: number; onDelete: () => void; onRepeat: () => void }) {
  const mealsCount = plan.variants[0]?.days.reduce((s, d) => s + d.meals.length, 0) ?? plan.settings.days * plan.settings.mealSlots.length;
  return (
    <Card className="animate-fade-up p-5" hover>
      <div style={{ animationDelay: `${index * 60}ms` }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-ink-900">{plan.title}</h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-ink-400">
              <CalendarDays size={13} /> {fmtDate(plan.createdAt.slice(0, 10))} · создано
            </p>
          </div>
          <Badge tone={plan.status === 'confirmed' ? 'green' : plan.status === 'draft' ? 'amber' : 'gray'}>
            {plan.status === 'confirmed' ? '✓ утверждён' : plan.status === 'draft' ? 'черновик' : plan.status}
          </Badge>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-ink-600">
          <Badge tone="cream">📅 {plan.settings.days} {plural(plan.settings.days, 'день', 'дня', 'дней')}</Badge>
          <Badge tone="cream">
            <Users size={12} /> {plan.settings.persons} {plural(plan.settings.persons, 'человек', 'человека', 'человек')}
          </Badge>
          <Badge tone="cream">🍽️ {mealsCount} {plural(mealsCount, 'блюдо', 'блюда', 'блюд')}</Badge>
          <Badge tone="cream">{plan.variants.length} {plural(plan.variants.length, 'вариант', 'варианта', 'вариантов')}</Badge>
        </div>
        <div className="mt-5 flex items-center gap-2">
          <Link to={`/plans/${plan.id}`} className="btn-primary btn-sm flex-1">
            Открыть меню
          </Link>
          <button type="button" className="btn-icon" onClick={onRepeat} title="Повторить план">
            <Copy size={15} />
          </button>
          <button type="button" className="btn-icon hover:!bg-red-50 hover:!text-red-600" onClick={onDelete} title="Удалить">
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </Card>
  );
}

export function buildPlanDates(days: number): string {
  return datePlusDays(days);
}

export function newPlanId(): string {
  return uid();
}
