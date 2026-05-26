# Pharmacy.IA

> Plataforma SaaS de gestão de clientes com inteligência artificial para farmácias.

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Auth0](https://img.shields.io/badge/Auth0-EB5424?style=for-the-badge&logo=auth0&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

---

## 🎯 Sobre o Projeto

**Pharmacy.IA** é um SaaS desenvolvido para otimizar a gestão de clientes em farmácias, utilizando inteligência artificial para recomendações e automação de processos. O sistema oferece:

- Cadastro e gerenciamento de clientes
- Planos de assinatura com trial de 30 dias
- Autenticação segura via Auth0 + Supabase
- Dashboard com métricas e relatórios

Este projeto demonstra minhas habilidades em **arquitetura de SaaS multi-tenant**, **integração de autenticação externa**, **modelagem de banco de dados relacional** e **práticas de segurança**.

---

## 🧠 Stack Tecnológica

| Camada | Tecnologias |
|--------|-------------|
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| **Backend** | Next.js API Routes, Node.js |
| **Banco de Dados** | Supabase (PostgreSQL) |
| **Autenticação** | Auth0 (Universal Login) + Supabase Auth sync |
| **Validação** | React Hook Form, Zod |
| **Estado** | TanStack Query |
| **Deploy** | VPS próprio (infraestrutura dedicada) |

---

## 🚀 Execução Local

### Pré-requisitos

- Node.js 18+
- Contas: [Supabase](https://supabase.com) e [Auth0](https://auth0.com)

### Passos


# Clone o repositório
git clone https://github.com/AxiomP/pharmacy-ia.git
cd pharmacy-ia

# Instale dependências
npm install

# Configure variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com suas credenciais (Supabase, Auth0)

# Execute as migrações do banco (Supabase SQL)
# O schema está em supabase/schema.sql

# Inicie o servidor de desenvolvimento
npm run dev


Acesse `http://localhost:3000`

### Scripts úteis

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run lint` | ESLint |
| `npm run type-check` | Validação TypeScript |

---

## 🔐 Autenticação

- **Auth0** gerencia o login universal (Google, e-mail/senha)
- **Supabase** armazena os dados do usuário (sincronização via webhook)
- **Middleware** protege rotas baseado em sessão

---

## 🗄️ Estrutura do Projeto (resumida)

```
src/
├── app/
│   ├── api/           # Endpoints (auth, signup, etc.)
│   ├── cadastro/      # Página de cadastro da farmácia
│   ├── login/         # Página de login (redirect Auth0)
│   └── dashboard/     # Dashboard protegido
├── components/        # UI reutilizável
├── lib/
│   ├── auth0.ts       # Helpers Auth0
│   ├── supabase/      # Clientes Supabase
│   └── validations/   # Schemas Zod
└── middleware.ts      # Proteção de rotas
```

---

## 📊 O que este projeto evidencia

- **Arquitetura SaaS**: Modelagem de planos, trial, gerenciamento de assinaturas.
- **Integração Auth0 + Supabase**: Sincronização de usuários entre serviços.
- **Segurança**: Variáveis de ambiente, proteção de rotas, sanitização de entradas.
- **Organização de código**: Separação de camadas (lib, components, app).

---

## 📫 Contato

Projeto de portfólio – para mais informações, consulte meu perfil:

- **GitHub**: [github.com/AxiomP](https://github.com/AxiomP)
- **LinkedIn**: [linkedin.com/in/gm5/](https://www.linkedin.com/in/gm5/)

---

*“Código limpo, arquitetura consistente e foco no problema.”*
