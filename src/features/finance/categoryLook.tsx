import {
  Baby,
  Banknote,
  Bike,
  BookOpen,
  Bot,
  Briefcase,
  Bus,
  Car,
  Clapperboard,
  Coffee,
  CreditCard,
  Dumbbell,
  Ellipsis,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Music,
  PawPrint,
  PencilLine,
  Percent,
  PiggyBank,
  Pill,
  Plane,
  Receipt,
  Repeat,
  Scissors,
  Shirt,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Stethoscope,
  TrainFront,
  TreePalm,
  TrendingUp,
  Utensils,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Category } from '@/data/finance'
import { cn } from '@/lib/cn'

/** Curated icon set; the key is stored in `categories.icon`. Older values (emoji) still render. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'shopping-basket': ShoppingBasket,
  'shopping-cart': ShoppingCart,
  utensils: Utensils,
  coffee: Coffee,
  house: House,
  zap: Zap,
  wifi: Wifi,
  smartphone: Smartphone,
  bus: Bus,
  train: TrainFront,
  car: Car,
  fuel: Fuel,
  plane: Plane,
  'tree-palm': TreePalm,
  'heart-pulse': HeartPulse,
  stethoscope: Stethoscope,
  pill: Pill,
  dumbbell: Dumbbell,
  bike: Bike,
  sparkles: Sparkles,
  scissors: Scissors,
  shirt: Shirt,
  gift: Gift,
  'hand-heart': HandHeart,
  gamepad: Gamepad2,
  clapperboard: Clapperboard,
  music: Music,
  'book-open': BookOpen,
  'graduation-cap': GraduationCap,
  pencil: PencilLine,
  laptop: Laptop,
  bot: Bot,
  repeat: Repeat,
  receipt: Receipt,
  wrench: Wrench,
  baby: Baby,
  paw: PawPrint,
  'credit-card': CreditCard,
  banknote: Banknote,
  briefcase: Briefcase,
  landmark: Landmark,
  percent: Percent,
  'piggy-bank': PiggyBank,
  'trending-up': TrendingUp,
  ellipsis: Ellipsis,
}

/** Palette keys stored in `categories.color`; the colors are CSS tokens (--cat-*) in index.css. */
export const CATEGORY_COLORS = [
  'red',
  'orange',
  'amber',
  'lime',
  'green',
  'teal',
  'cyan',
  'blue',
  'violet',
  'pink',
  'brown',
  'gray',
] as const

export const categoryColor = (color: string | null) =>
  `var(--cat-${color && (CATEGORY_COLORS as readonly string[]).includes(color) ? color : 'gray'})`

/** Colored circle with the category icon; an emoji or the first letter when there is no icon. */
export function CategoryIcon(props: {
  category: Pick<Category, 'icon' | 'color' | 'name'>
  size?: number
  className?: string
}) {
  const { icon, color, name } = props.category
  const size = props.size ?? 36
  const Icon = icon ? CATEGORY_ICONS[icon] : undefined
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-medium',
        props.className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: categoryColor(color),
        color: 'var(--cat-fg)',
        fontSize: size * 0.42,
      }}
    >
      {Icon ? <Icon size={Math.round(size * 0.5)} /> : (icon ?? name.slice(0, 1).toUpperCase())}
    </span>
  )
}

/** Same circle for rows without a category (transfer, adjustment, «Без категории»). */
export function NeutralIcon(props: { icon: LucideIcon; size?: number }) {
  const size = props.size ?? 36
  const Icon = props.icon
  return (
    <span
      aria-hidden
      className="bg-raised text-muted inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.5)} />
    </span>
  )
}
