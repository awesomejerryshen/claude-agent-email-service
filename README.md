# 🤖 Claude Agent Email Service

**Build AI Agents as a Service - Customers interact via email, you host agents with TypeScript and Claude SDK.**

---

## 📊 Project Overview

Transform your business logic into intelligent, conversational agents.

**Key Features:**
- 🤖 Multi-Agent Platform - Host multiple specialized AI agents
- 📧 Email Gateway Service - IMAP/SMTP integration for customer email
- 🏗️ Skill Runtime Service - Sandboxed code execution with version control
- 📚 Skill Registry Service - Skill marketplace and management
- 💾 Data Layer - PostgreSQL + Redis for persistence
- 🧠 Claude Agent Platform - AI-powered email composition using Claude SDK
- 🛠️ Security & Reliability - Agent isolation, resource limits, code integrity
- 📈 Scalability - Horizontal and vertical scaling support

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     ┌─────────────────────────┐              │
│                     │  Customer Email   │              │
│                     └─────────────────────────┘              │
│                                                               │              │
│                     ┌───────────────────────────┐              │
│                     │  Email Gateway Service  │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  Agent Manager Service  │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  Claude Agent Platform  │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  Skill Runtime Service  │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  Skill Registry Service  │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  Data Layer            │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  External Services     │              │
│                     └───────────────────────────┘              │
│                     │              │              │
│                     ┌───────────────────────────┐              │
│                     │  You (OpenClaw Agent)│              │
│                     └───────────────────────────┘              │
└──────────────────────────────────────────────────────────────────────────┘
     │
     ▼
┌───────────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Location

**Workspace:** `/home/node/.openclaw/workspace/projects/claude-agent-email-service/`

---

## 🎯 Quick Start

### Prerequisites

- Node.js 20+
- TypeScript 5+
- PostgreSQL 15+ (for production)
- Redis 7+ (for production)
- Claude API key (Anthropic)
- Email account with SMTP/IMAP access

### Installation

```bash
# Clone repository
git clone https://github.com/awesomejerryshen/claude-agent-email-service.git
cd claude-agent-email-service

# Install dependencies
pnpm install

# Configure environment
cp .env.example .env
# Edit .env with your credentials

# Start services
pnpm dev
```

---

## 📚 Documentation

### Architecture Guide
- [Architecture Overview](docs/architecture.md) - Complete system architecture with Mermaid diagrams
- [Skill Development Guide](docs/skill-development-guide.md) - How to build executable skills

### Examples
- [Customer Support Agent](examples/customer-support-agent.md) - Example customer service agent
- More examples coming soon...

---

## 🏗️ Services

### 1. Email Gateway Service
**Technology:** Node.js, Nodemailer, BullMQ, Redis

**Features:**
- IMAP email polling
- Email content parsing (text + attachments)
- Message queue for reliable processing
- SMTP email sending with delivery tracking
- Bounce handling and retry logic

**API Endpoints:**
- `POST /api/v1/messages` - Receive email from customers
- `POST /api/v1/send` - Send agent responses

---

### 2. Agent Manager Service
**Technology:** Node.js, Express, PostgreSQL

**Features:**
- Multi-agent lifecycle management
- Email-to-agent routing based on skills and intent
- Agent state persistence
- Context and memory management
- Performance monitoring and metrics collection

**Agent Definition:**
```typescript
interface Agent {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  maxTokens: number;
  temperature: number;
  skills: string[];
  externalIntegrations: ExternalService[];
}
```

---

### 3. Claude Agent Platform
**Technology:** Node.js, Claude SDK (Anthropic)

**Features:**
- Create and manage Claude client instances per agent
- Stream responses for real-time email composition
- Conversation context and history management
- Tool use capabilities (call external APIs from skills)
- Rate limiting and error handling

**Claude Integration:**
```typescript
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

const message = await client.messages.create({
  model: 'claude-3-5-sonnet',
  maxTokens: 4096,
  messages: [...]
});
```

---

### 4. Skill Runtime Service
**Technology:** Node.js, Docker

**Features:**
- Docker container management for isolated execution
- Skill code verification (checksums)
- Multi-runtime support (Node.js, Python 3, Bash)
- Resource limit enforcement (CPU, memory, timeout)
- Sandboxed execution environment
- Performance monitoring and telemetry

**Skill Configuration:**
```typescript
interface Skill {
  id: string;
  name: string;
  version: string;
  code: string | Buffer;  // Executable code
  language: 'node' | 'python3' | 'bash';
  runtime: 'node' | 'python3' | 'sh';
  dependencies: Dependency[];
  permissions: Permission[];
  config: SkillConfig;
  entryPoint: string;
}
```

---

### 5. Skill Registry Service
**Technology:** Node.js, PostgreSQL

**Features:**
- Skill metadata storage
- Version management (multiple versions per skill)
- Integrity checks and validation
- Permission system (network, file, env, external api)
- Usage analytics
- Marketplace features (open for extensions)

---

### 6. Data Layer
**Technology:** PostgreSQL, Redis, ioredis

**Features:**
- Persistent data storage
- Connection pooling
- Caching and queue management
- Transaction management
- Backup and restore functionality

**Database Schema:**
```sql
-- Agents table
CREATE TABLE agents (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  system_prompt TEXT,
  max_tokens INTEGER,
  temperature DECIMAL,
  skills TEXT[],
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## 🛠️ Security & Reliability

### Agent Isolation
- Each agent runs in isolated environment
- Skill execution sandboxed with resource limits
- Permission system for fine-grained control
- Code integrity verification (SHA256 checksum)
- Version management with rollback support

### Performance
- Retry logic with exponential backoff
- Circuit breaker for fault tolerance
- Connection pooling for database efficiency
- Redis caching for high-throughput operations

---

## 📈 Scalability

### Horizontal Scaling
- Email gateway: 3 replicas
- Agent manager: 5 replicas
- Skill runtime: 10 replicas
- Docker Compose configuration for multiple instances

### Vertical Scaling
- Database sharding and read replicas
- Connection pooling optimization
- Load balancing with Nginx (future)
- Caching strategies (Redis cluster mode)

---

## 🔧 Development

### Scripts
- `pnpm dev` - Start development servers
- `pnpm build` - Build all packages
- `pnpm test` - Run tests
- `pnpm lint` - Lint TypeScript code
- `pnpm format` - Format code

### Build
- Docker images for each service
- Docker Compose for orchestration
- CI/CD with GitHub Actions (coming soon)

---

## 🚀 Deployment

### Local Development
```bash
# Start all services
pnpm dev

# Or start individual services
pnpm --filter @agent-platform dev
pnpm --filter @skill-runtime dev
```

### Production
```bash
# Build Docker images
docker-compose build

# Deploy to production
docker-compose up -d
```

---

## 📊 Monitoring

### Metrics to Track
- **Email Processing:** Total emails, processing time, queue size
- **Agent Performance:** Active agents, total conversations, avg response time, success rate
- **Skill Execution:** Skills executed, success rate, timeout rate, resource usage
- **System Health:** Service uptime, error rates, response times

---

## 🎯 Use Cases

### Business Automation
- **E-commerce:** Order tracking, returns, recommendations
- **Finance:** Transaction processing, account inquiries
- **Healthcare:** Appointment booking, prescription refills
- **Legal:** Document generation, case status

---

## 🔐 Security

### Authentication
- Email account authentication (IMAP/SMTP)
- Agent API key management
- Token-based service authentication
- OAuth integration options (coming soon)

### Data Protection
- Input sanitization and validation
- SQL injection prevention
- XSS protection in HTML emails
- Attachment scanning
- Rate limiting per IP

### Access Control
- Role-based access control (admin, agent, viewer)
- Multi-tenant support (future)
- API key management and rotation

---

## 📝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## 📄 License

MIT License - See [LICENSE](LICENSE) for details

---

## 👨‍💻 Author

Created by **AwesomeJerry** for OpenClaw

---

**Built with ❤️ using Claude SDK + TypeScript + Docker**

---

**🚀 Ready to build AI agents as a service!**
