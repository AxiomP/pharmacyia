'use client'

import Link from 'next/link'
import { Logo } from '@/components/ui/logo'
import { Button } from '@/components/ui/button'
import { UserCircle2, Menu } from 'lucide-react'
import { useState } from 'react'

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/sobre-nos', label: 'Sobre nós' },
    { href: '/fale-conosco', label: 'Fale conosco' },
  ]

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white shadow-sm">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Logo href="/" size="md" />

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-12 lg:gap-16">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-gray-700 hover:text-primary-600 transition-colors font-medium"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Auth Button */}
          <div className="hidden md:flex items-center gap-4">
            <Button asChild variant="ghost" className="gap-2 py-3 px-4">
              <Link href="/login">
                <UserCircle2 className="h-6 w-6 text-primary-600" />
                <div className="text-left space-y-0 mb-0">
                  <div className="text-sm text-gray-500 leading-none">Boas-vindas!</div>
                  <div className="text-base font-bold text-gray-900 leading-none">Entrar ou cadastrar</div>
                </div>
              </Link>
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-gray-700"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-gray-200">
            <nav className="flex flex-col gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-gray-700 hover:text-primary-600 transition-colors font-medium py-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/login"
                className="text-primary-600 font-semibold py-2 flex items-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                <UserCircle2 className="h-5 w-5" />
                Entrar ou cadastrar
              </Link>
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
