'use client'

import { Header } from '@/components/layout/header'
import { Footer } from '@/components/layout/footer'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Mail, Clock, HelpCircle } from 'lucide-react'

export default function FaleConoscoPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Header />

      <section className="relative bg-gradient-hero text-white overflow-hidden py-16">
        {/* Camada de padrão (os pontos sutis de fundo) */}
        <div className="absolute inset-0 bg-[url('/images/hero-pattern.svg')] opacity-10"></div>

        {/* Camada de brilho animado com as cores primary e cyan */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary-600/20 via-cyan-500/10 to-primary-900/20 animate-gradient"></div>

        <div className="container mx-auto px-4 relative z-10 text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold mb-6">Fale Conosco</h1>
          <p className="text-xl text-blue-100 max-w-2xl mx-auto">Estamos aqui para ajudar você e sua farmácia.</p>
        </div>
      </section>

      <section className="py-16 container mx-auto px-4">
        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          
          {/* Card de E-mail */}
          <Card className="border-gray-200 shadow-md flex flex-col justify-center">
            <CardHeader>
              <div className="h-12 w-12 rounded-full bg-primary-100 flex items-center justify-center mb-4">
                <HelpCircle className="h-6 w-6 text-primary-600" />
              </div>
              <CardTitle className="text-2xl text-gray-900">Ficou alguma dúvida?</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 mb-6">
                Caso não encontre todas as informações de que precisa, entre em contato através do nosso e-mail comercial:
              </p>
              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg border border-gray-100">
                <Mail className="h-5 w-5 text-primary-600" />
                <a href="mailto:contatooficialpharmacy.ia@gmail.com" className="text-primary-700 font-semibold hover:underline">
                  contatooficialpharmacy.ia@gmail.com
                </a>
              </div>
            </CardContent>
          </Card>

          {/* Card de Horários */}
          <Card className="border-gray-200 shadow-md bg-gray-900 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-cyan-500 rounded-full blur-3xl opacity-20"></div>
            <CardHeader>
              <div className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center mb-4">
                <Clock className="h-6 w-6 text-cyan-400" />
              </div>
              <CardTitle className="text-2xl text-white">Horários de Atendimento</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-gray-700 pb-2">
                  <span className="text-gray-300">Segunda a Sexta</span>
                  <span className="font-semibold text-cyan-400">24 horas</span>
                </div>
                <div className="flex justify-between items-center border-b border-gray-700 pb-2">
                  <span className="text-gray-300">Sáb, Dom e Feriados</span>
                  <span className="font-semibold text-white">07h às 22h</span>
                </div>
              </div>
              <div className="bg-white/5 rounded-lg p-4 border border-white/10 text-sm">
                <p className="text-gray-300 mb-1 font-medium italic">Plantão Noturno (22h às 07h)</p>
                <p className="text-gray-400">Atendimento exclusivo a loja parada (situações vitais).</p>
              </div>
            </CardContent>
          </Card>

        </div>
      </section>

      <Footer />
    </div>
  )
}