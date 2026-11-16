import type { ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

const field =
  'border-line bg-surface text-fg placeholder:text-faint h-10 w-full rounded-md border px-3 text-[15px] outline-none focus:border-accent'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(field, className)} {...props} />
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(field, className)} {...props} />
}

export function Button({
  variant = 'ghost',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  return (
    <button
      className={cn(
        'inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium disabled:opacity-50',
        variant === 'primary' && 'bg-accent text-accent-fg',
        variant === 'ghost' && 'text-muted hover:bg-raised hover:text-fg',
        variant === 'danger' && 'text-danger hover:bg-raised',
        className,
      )}
      {...props}
    />
  )
}
