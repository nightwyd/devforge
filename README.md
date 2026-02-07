# DevForge

> Automated load testing platform for Roblox games

Break your game before players do. Find crashes, lag, and memory leaks in minutes.

## Features

- **Automated Load Testing** - Test with 5-100 concurrent bots
- **Performance Metrics** - Real-time FPS, ping, memory monitoring
- **Security Scanning** - Detect exploit vulnerabilities
- **Detailed Reports** - Bottleneck detection & optimization recommendations
- **Pay-per-Test** - No subscriptions, credit-based pricing

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Stripe account (for payments)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/devforge.git
cd devforge

# Install backend dependencies
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with your credentials

# Start backend
npm run dev
```

### Docker Deployment

```bash
# Configure environment
cp backend/.env.example backend/.env

# Start all services
docker-compose up -d
```

Access at `http://localhost:8080`

## Tech Stack

- **Frontend:** HTML/CSS, Vanilla JavaScript
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL
- **Payments:** Stripe
- **Deployment:** Docker, Docker Compose

## Documentation

- [Quick Start Guide](QUICKSTART.md) - Deploy in 30 minutes
- [Marketing Strategy](MARKETING.md) - Complete growth plan
- [Project Summary](PROJECT_SUMMARY.md) - Full overview

## Pricing

| Plan | Price | Bots | Duration |
|------|-------|------|----------|
| Starter | $5 | 10 | 30 min |
| Pro | $20 | 50 | 30 min |
| Enterprise | $50 | 100 | 60 min |

**Free trial:** 1 test with 5 bots (no credit card required)

## Project Structure

```
devforge/
├── frontend/           # Landing page & dashboard
├── backend/           # API server (TypeScript)
│   ├── src/
│   │   ├── routes/   # API endpoints
│   │   └── services/ # Business logic
├── bots/             # Load testing bots
├── docker-compose.yml
└── README.md
```

## Environment Variables

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=devforge
DB_USER=postgres
DB_PASSWORD=your_password

JWT_SECRET=your_jwt_secret
STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_WEBHOOK_SECRET=whsec_your_secret
```

## License

MIT License - see [LICENSE](LICENSE) file

## Contact

- Email: hi@devforge.io
- Twitter: [@devforge](https://twitter.com/devforge)

---

**Not affiliated with Roblox Corporation**
