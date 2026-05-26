'use client'

import { Header } from '@/components/layout/header'
import { Footer } from '@/components/layout/footer'
import { Rocket, TrendingUp, CheckCircle2 } from 'lucide-react'

export default function SobreNosPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Header />

      {/* Hero Section */}
      <section className="relative bg-gradient-hero text-white overflow-hidden py-16">
        {/* Camada de padrão (os pontos sutis de fundo) */}
        <div className="absolute inset-0 bg-[url('/images/hero-pattern.svg')] opacity-10"></div>

        {/* Camada de brilho animado com as cores primary e cyan */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary-600/20 via-cyan-500/10 to-primary-900/20 animate-gradient"></div>

        <div className="container mx-auto px-4 relative z-10 text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold mb-6">
            Sobre a Pharmacy.IA
          </h1>
          <p className="text-xl text-blue-100 max-w-2xl mx-auto">
            Inovação e inteligência para o futuro do setor farmacêutico.
          </p>
        </div>
      </section>

      {/* Conteúdo Institucional */}
      <section className="py-16 container mx-auto px-4">
        <div className="max-w-4xl mx-auto bg-white p-8 md:p-12 rounded-2xl shadow-sm border border-gray-100 space-y-8 text-lg text-gray-700 leading-relaxed">
          <div>
            <h2 className="text-3xl font-bold text-gray-900 mb-6 flex items-center gap-3">
              <Rocket className="h-8 w-8 text-cyan-500" />
              Nossa Missão
            </h2>
            <p className="mb-6">
              A <span className="font-bold text-primary-600">Pharmacy.IA</span> foi criada com um propósito claro: 
              <span className="font-medium text-gray-900"> automatizar o atendimento via WhatsApp</span> e 
              transformar a forma como farmácias se conectam com seus consumidores.
            </p>
            <p>
              Nossa tecnologia inteligente não apenas agiliza o atendimento, como também monitora o 
              comportamento do cliente, oferecendo insights valiosos para campanhas mais eficazes e personalizadas.
            </p>
          </div>

          {/* Bloco de Resultados Horizontal */}
          <div className="bg-cyan-50 p-6 rounded-xl border border-cyan-100">
            <h3 className="font-bold text-cyan-800 mb-6 flex items-center justify-center gap-2">
              <TrendingUp className="h-5 w-5" />
              O Resultado?
            </h3>
            <div className="flex flex-col md:flex-row items-center justify-evenly w-full gap-6 md:gap-4">
              {["Mais vendas", "Mais rentabilidade", "Mais fidelização", "Mais controle"].map((item) => (
                <div key={item} className="flex items-center gap-2 text-cyan-900 font-medium whitespace-nowrap">
                  <CheckCircle2 className="h-5 w-5 text-cyan-500" /> {item}
                </div>
              ))}
            </div>
          </div>

          <p>
            Com a Pharmacy.IA, sua farmácia entra na era digital com força total oferecendo 
            conveniência, eficiência e uma experiência que conquista o consumidor final.
          </p>
        </div>
      </section>

      <Footer />
    </div>
  )
}