import type { HabitRules } from '@/data/settings'

function Block(props: { title: string; items: string[] }) {
  return (
    <section className="border-line bg-surface rounded-lg border px-3 py-2">
      <h2 className="text-muted mb-1 text-[11px] font-medium tracking-wide uppercase">
        {props.title}
      </h2>
      <ul className="flex flex-col gap-1 text-sm leading-snug">
        {props.items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="bg-accent mt-[0.45em] size-1.5 shrink-0 rounded-full" />
            <span className="whitespace-pre-line">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Day rules and personal reminders from `user_settings.habit_rules`. Read-only; hidden when absent. */
export function HabitRulesPanel({ rules }: { rules: HabitRules | undefined }) {
  if (!rules?.rulesText && !rules?.focusText) return null
  return (
    <div className="mb-4 grid gap-2 md:grid-cols-2">
      {rules.rulesText && <Block title="Правила дня" items={rules.rulesText} />}
      {rules.focusText && <Block title="Фокус" items={rules.focusText} />}
    </div>
  )
}
