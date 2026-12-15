import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge only knows Tailwind's own sizes, so it reads `text-label` as
 * a color and drops it beside `text-muted-foreground`. Teach it the type scale
 * in app/globals.css; add a size here when adding one there.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['hero', 'amount', 'heading', 'name', 'title', 'label'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
