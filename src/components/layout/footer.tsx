import Link from 'next/link'
import { Phone, Mail, Linkedin, Facebook, Instagram } from 'lucide-react'

export function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Telefone */}
          <div className="text-center">
            <h3 className="text-primary-600 font-bold text-lg mb-4">Telefone</h3>
            <div className="flex items-center justify-center gap-2 text-gray-700">
              <Phone className="h-5 w-5" />
              <a href="tel:+5511945915036" className="hover:text-primary-600 transition-colors">
                (11) 94591-5036
              </a>
            </div>
          </div>

          {/* Redes Sociais */}
          <div className="text-center">
            <h3 className="text-primary-600 font-bold text-lg mb-4">
              Siga a Pharmacy.IA
            </h3>
            <div className="flex items-center justify-center gap-4">
              <a
                href="https://instagram.com/pharmacy.ia?igsh=aWttd212bWlyMjRw"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-600 hover:text-primary-700 transition-colors"
              >
                <Instagram className="h-6 w-6" />
              </a>
            </div>
          </div>

          {/* E-mail */}
          <div className="text-center">
            <h3 className="text-primary-600 font-bold text-lg mb-4">E-mail</h3>
            <div className="flex items-center justify-center gap-2 text-gray-700">
              <Mail className="h-5 w-5" />
              <a
                href="mailto:contatooficialpharmacy.ia@gmail.com"
                className="hover:text-primary-600 transition-colors text-sm"
              >
                contatooficialpharmacy.ia@gmail.com
              </a>
            </div>
          </div>
        </div>

        {/* Copyright e Links */}
        <div className="border-t border-gray-200 pt-8 text-center">
          <p className="text-gray-600 mb-4">
            &copy; {new Date().getFullYear()} Pharmacy.IA. Todos os direitos reservados.
          </p>
          <div className="flex flex-wrap justify-center gap-6">
            <Link
              href="/sobre-nos"
              className="text-gray-600 hover:text-primary-600 transition-colors"
            >
              Sobre nós
            </Link>
            <Link
              href="/fale-conosco"
              className="text-gray-600 hover:text-primary-600 transition-colors"
            >
              Fale conosco
            </Link>
            
          </div>
        </div>
      </div>
    </footer>
  )
}
