import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  href?: string
  showText?: boolean
}

const sizeMap = {
  sm: { width: 32, height: 32, text: 'text-base' },
  md: { width: 48, height: 48, text: 'text-xl' },
  lg: { width: 64, height: 64, text: 'text-2xl' },
  xl: { width: 96, height: 96, text: 'text-4xl' },
}

export function Logo({ size = 'md', className, href, showText = true }: LogoProps) {
  const { width, height, text } = sizeMap[size]

  const content = (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="relative flex-shrink-0" style={{ width, height }}>
        <Image
          src="/images/favicom.png"
          alt="Pharmacy.IA Logo"
          width={width}
          height={height}
          className="object-contain"
          priority
        />
      </div>
      {showText && (
        <span
          className={cn(
            'font-bold text-pharmacy-blue',
            text
          )}
          style={{ fontFamily: 'Georgia, serif' }}
        >
          Pharmacy<span className="text-pharmacy-blue">.IA</span>
        </span>
      )}
    </div>
  )

  if (href) {
    return (
      <Link href={href} className="inline-flex">
        {content}
      </Link>
    )
  }

  return content
}
