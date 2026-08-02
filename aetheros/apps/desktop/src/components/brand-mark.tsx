import { cn } from '@/lib/utils'

export function BrandMark({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-gradient-to-br from-[#060816] to-[#0B1020]',
        className
      )}
      {...props}
    >
      <svg viewBox="0 0 32 32" className="size-full object-contain p-1">
        <defs>
          <linearGradient id="brandGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0066FF" />
            <stop offset="50%" stopColor="#00D4FF" />
            <stop offset="100%" stopColor="#9933FF" />
          </linearGradient>
          <linearGradient id="eyeGlow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00D4FF" />
            <stop offset="100%" stopColor="#00FFFF" />
          </linearGradient>
        </defs>

        <path
          fill="url(#brandGradient)"
          d="M16 0 L5 2 L1 6 L4 10 L2 14 L0 20 L3 25 L8 29 L16 32 L24 29 L29 25 L32 20 L30 14 L28 10 L31 6 L27 2 Z"
        />

        <path fill="#060816" d="M14 7 L6 24 L8 24 L15 7 Z" />
        <path fill="#060816" d="M17 7 L24 24 L26 24 L18 7 Z" />
        <path fill="#060816" d="M11 16 L21 16 L21 18 L11 18 Z" />

        <ellipse cx="8" cy="12" rx="1.3" ry="0.7" fill="url(#eyeGlow)" />
        <ellipse cx="24" cy="12" rx="1.3" ry="0.7" fill="url(#eyeGlow)" />

        <ellipse cx="16" cy="27" rx="1.8" ry="1" fill="#060816" />
      </svg>
    </span>
  )
}
