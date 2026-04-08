<div align="center">

<svg width="600" height="120" viewBox="0 0 600 120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="titleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#00f5ff;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#7c4dff;stop-opacity:1" />
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="4" result="coloredBlur"/>
      <feMerge>
        <feMergeNode in="coloredBlur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="600" height="120" rx="12" fill="#0a0e1a"/>
  <text
    x="300"
    y="75"
    text-anchor="middle"
    font-family="'Segoe UI', Arial, sans-serif"
    font-size="64"
    font-weight="800"
    letter-spacing="4"
    fill="url(#titleGrad)"
    filter="url(#glow)"
  >Quinance</text>
</svg>

**AI-Powered Financial Management Platform**

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat-square&logo=docker&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

</div>

---

Quinance is a full-stack financial management platform built for small businesses and freelancers. It combines double-entry bookkeeping, AI-powered transaction analysis, and OCR document processing into a single, self-hostable application.

## Features

- **AI Transaction Analysis** — Multi-provider support (OpenAI, Anthropic, Ollama) for automatic categorisation and smart account code suggestions
- **Double-Entry Bookkeeping** — GAAP-compliant chart of accounts with full journal entry validation
- **OCR Document Processing** — Extract line items and totals from receipts and invoices automatically
- **Financial Reports** — Profit & Loss, Balance Sheet, and Trial Balance generated on demand
- **Invoice & Bill Management** — Create, send, and track invoices and vendor bills
- **Payment Reconciliation** — Match payments to invoices and bills
- **Portfolio Tracking** — Monitor assets and investments alongside your books
- **Multi-Tenant Architecture** — Full data isolation per company, ready to scale
- **Tax Agent** — AI-assisted tax workflow and document preparation

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React, Material UI, TypeScript |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite via Knex.js (migrations included) |
| Auth | JWT with bcrypt |
| AI | OpenAI / Anthropic / Ollama |
| Deployment | Docker, Docker Compose |

## Quick Start

```bash
# Clone
git clone https://github.com/jasonjoplin25/Quinance.git
cd Quinance/Financial-App

# Backend
cd backend
npm install
cp .env.example .env        # set JWT_SECRET and CORS_ORIGIN
npm run db:migrate
npm run db:seed
npm start                   # http://localhost:3001

# Frontend (new terminal)
cd ../frontend
npm install
npm run dev                 # http://localhost:3000
```

Or with Docker:

```bash
cd Financial-App
docker-compose up -d
```

## Environment Variables

```env
NODE_ENV=development
PORT=3001
JWT_SECRET=your-secret-key
CORS_ORIGIN=http://localhost:3000

# Optional AI providers
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
OLLAMA_BASE_URL=http://localhost:11434
```

## License

MIT — see [LICENSE](Financial-App/LICENSE) for details.
