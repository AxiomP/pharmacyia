'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Header } from '@/components/layout/header'
import { Footer } from '@/components/layout/footer'
import {
  ArrowRight,
  MessageSquare,
  TrendingUp,
  Users,
  BarChart3,
  Bot,
  Target,
  Bell,
  Sparkles,
  Check,
} from 'lucide-react'

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* Enhanced Hero Section */}
      <section className="relative bg-gradient-hero text-white overflow-hidden">
        <div className="absolute inset-0 bg-[url('/images/hero-pattern.svg')] opacity-10"></div>

        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary-600/20 via-cyan-500/10 to-primary-900/20 animate-gradient"></div>

        <div className="container mx-auto px-4 pt-12 pb-20 md:pt-16 md:pb-32 relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left side - Hero content */}
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 bg-cyan-500/20 border border-cyan-400/30 rounded-full px-4 py-2 mb-6">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <span className="text-sm font-medium text-cyan-100">
                  Potencializado por Inteligência Artificial
                </span>
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold mb-6 leading-tight">
                CONECTE SUA FARMÁCIA AO CONSUMIDOR
              </h1>

              <p className="text-xl md:text-2xl text-blue-100 mb-8 leading-relaxed">
                Automatize o atendimento no WhatsApp, entenda o perfil dos seus
                clientes e <span className="text-cyan-300 font-semibold">aumente suas vendas</span> com IA
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Button
                  asChild
                  size="lg"
                  className="bg-cyan-500 hover:bg-cyan-600 text-white rounded-full px-8 py-6 text-lg font-semibold shadow-xl hover:shadow-2xl transition-all"
                >
                  <Link href="/cadastro">
                    Começar Grátis
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>

                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="bg-white/10 border-2 border-white/30 text-white hover:bg-white/20 rounded-full px-8 py-6 text-lg font-semibold backdrop-blur-sm"
                >
                  <Link href="/cadastro">Agendar Demonstração</Link>
                </Button>
              </div>

              <div className="mt-12 flex flex-wrap items-center gap-8 justify-center lg:justify-start text-sm">
                {/*<div className="flex items-center gap-2">
                  <Check className="h-5 w-5 text-green-400" />
                  <span>Sem cartão de crédito</span>
                </div>*/}
                <div className="flex items-center gap-2">
                  <Check className="h-5 w-5 text-green-400" />
                  <span>Setup em 5 minutos</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-5 w-5 text-green-400" />
                  <span>Suporte em português</span>
                </div>
              </div>
            </div>

            {/* Right side - Dashboard mockup placeholder */}
            <div className="hidden lg:block">
              <div className="relative">
                {/* Glow effect */}
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/30 to-blue-500/30 rounded-3xl blur-3xl"></div>

                {/* Mockup placeholder - can be replaced with actual image */}
                <div className="relative bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-6 shadow-2xl">
                  <div className="space-y-4">
                    {/* Mock dashboard header */}
                    <div className="flex items-center gap-3 pb-4 border-b border-white/20">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500"></div>
                      <div className="flex-1">
                        <div className="h-3 bg-white/30 rounded w-32 mb-2"></div>
                        <div className="h-2 bg-white/20 rounded w-24"></div>
                      </div>
                    </div>

                    {/* Mock metrics */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <div className="h-2 bg-white/20 rounded w-20 mb-3"></div>
                        <div className="h-4 bg-cyan-400/50 rounded w-16"></div>
                      </div>
                      <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <div className="h-2 bg-white/20 rounded w-20 mb-3"></div>
                        <div className="h-4 bg-green-400/50 rounded w-16"></div>
                      </div>
                    </div>

                    {/* Mock chart */}
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10 h-32 flex items-end gap-2">
                      {[60, 80, 45, 90, 70, 85, 65].map((height, i) => (
                        <div
                          key={i}
                          className="flex-1 bg-gradient-to-t from-cyan-500 to-blue-500 rounded-t opacity-70"
                          style={{ height: `${height}%` }}
                        ></div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Wave separator */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg
            viewBox="0 0 1440 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto"
          >
            <path
              d="M0 0L60 10C120 20 240 40 360 46.7C480 53 600 47 720 43.3C840 40 960 40 1080 46.7C1200 53 1320 67 1380 73.3L1440 80V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0V0Z"
              fill="rgb(17, 24, 39)"
            />
          </svg>
        </div>
      </section>

      {/* Enhanced Features Section with Cards */}
      <section className="py-20 bg-gray-900 text-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <div>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
                Como a Pharmacy.IA funciona?
              </h2>
              <p className="text-xl text-gray-400 max-w-2xl mx-auto">
                Transforme sua farmácia com tecnologia de ponta em 4 passos simples
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            <FeatureCard
              icon={<Bot className="h-8 w-8" />}
              title="Chatbot IA no WhatsApp"
              description="Automatize o atendimento com respostas inteligentes 24h por dia"
              color="from-cyan-500 to-blue-600"
              delay={0.1}
            />

            <FeatureCard
              icon={<Target className="h-8 w-8" />}
              title="Atendimento Assertivo"
              description="Tenha mais praticidade e eficiência nas vendas online"
              color="from-blue-500 to-purple-600"
              delay={0.2}
            />

            <FeatureCard
              icon={<Users className="h-8 w-8" />}
              title="Perfil do Cliente"
              description="Mapeie o comportamento de compra e padrões de consumo"
              color="from-purple-500 to-pink-600"
              delay={0.3}
            />

            <FeatureCard
              icon={<TrendingUp className="h-8 w-8" />}
              title="Fidelização & Vendas"
              description="Alertas automáticos de recompra aumentam o faturamento"
              color="from-pink-500 to-red-600"
              delay={0.4}
            />
          </div>

          {/* CTA Card */}
          <div className="max-w-4xl mx-auto">
            <Card className="bg-gradient-to-br from-cyan-600 to-blue-700 border-none text-white">
              <CardContent className="p-8 md:p-12">
                <div className="grid md:grid-cols-2 gap-8 items-center">
                  <div>
                    <h3 className="text-2xl md:text-3xl font-bold mb-4">
                      Pronto para transformar sua farmácia?
                    </h3>
                    <p className="text-blue-100 mb-6">
                      Junte-se a centenas de farmácias que já aumentaram suas vendas
                      com nossa plataforma.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4">
                      <Button
                        asChild
                        size="lg"
                        className="bg-white text-cyan-600 hover:bg-gray-100 rounded-full px-8 font-semibold"
                      >
                        <Link href="/cadastro">Começar Agora</Link>
                      </Button>
                      <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="border-2 border-white bg-white text-primary-600 hover:bg-gray-100 rounded-full px-8 font-semibold"
                      >
                        <Link href="/login">Fazer Login</Link>
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                        <Check className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-bold text-lg">Teste grátis por 14 dias</p>
                        <p className="text-base text-blue-100">Sem compromisso, cancele quando quiser</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                        <Check className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-bold text-lg">Suporte especializado</p>
                        <p className="text-base text-blue-100">Time dedicado para te ajudar</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                        <Check className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-bold text-lg">Dados seguros</p>
                        <p className="text-base text-blue-100">Criptografia e backup automático</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}

interface FeatureCardProps {
  icon: React.ReactNode
  title: string
  description: string
  color: string
  delay: number
}

function FeatureCard({ icon, title, description, color }: FeatureCardProps) {
  return (
    <div className="transition-transform hover:-translate-y-2 duration-200">
      <Card className="h-full bg-gray-800 border-gray-700 hover:border-cyan-500/50 transition-all duration-300 group cursor-pointer">
        <CardContent className="p-6">
          {/* Icon with gradient */}
          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${color} mb-4 text-white shadow-lg group-hover:shadow-2xl transition-shadow`}>
            {icon}
          </div>

          {/* Content */}
          <h3 className="text-xl font-bold mb-2 text-white group-hover:text-cyan-400 transition-colors">
            {title}
          </h3>
          <p className="text-gray-400 leading-relaxed">{description}</p>

          {/* Hover indicator */}
          {/*<div className="mt-4 flex items-center text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity">
            <span className="text-sm font-medium">Saiba mais</span>
            <ArrowRight className="ml-2 h-4 w-4" />
          </div>*/}
        </CardContent>
      </Card>
    </div>
  )
}
