# Architecture Guide

## System Overview

The Claude Agent Email Service is a multi-tenant platform that:
1. Receives customer emails
2. Routes them to appropriate AI agents
3. Executes agent skills (executable code)
4. Sends responses back via email
5. Manages skill lifecycle and execution

## Components

### 1. Email Gateway Service

**Responsibilities:**
- Connect to IMAP/SMTP servers
- Poll for new emails
- Parse email content and attachments
- Extract context from email threads
- Queue emails for processing
- Send agent responses

**Tech Stack:**
- `node-imap` - IMAP connection
- `nodemailer` - SMTP sending
- `mailparser` - Email parsing
- `bull` - Queue system (Redis)

**API:**
```typescript
interface EmailGateway {
  connect(config: EmailConfig): Promise<void>
  poll(): AsyncIterable<EmailMessage>
  send(message: EmailMessage): Promise<void>
  markRead(messageId: string): Promise<void>
}
```

### 2. Agent Manager Service

**Responsibilities:**
- Manage agent lifecycle (start/stop/scale)
- Route incoming emails to correct agent
- Manage agent state and context
- Handle agent failures and retries
- Collect metrics and telemetry

**Agent Definition:**
```typescript
interface Agent {
  id: string
  name: string
  description: string
  systemPrompt: string
  maxTokens: number
  temperature: number
  skills: string[]
  externalIntegrations: ExternalService[]
}
```

**Routing Logic:**
```typescript
function routeEmailToAgent(
  email: EmailMessage,
  agents: Agent[]
): Agent {
  // Analyze email content
  const intent = analyzeIntent(email);

  // Find best matching agent
  const matched = agents.find(agent =>
    agent.skills.some(skill =>
      skillMatchesIntent(skill, intent)
    )
  );

  return matched || agents[0]; // Default agent
}
```

### 3. Skill Runtime Service

**Responsibilities:**
- Load skill code from registry
- Verify skill integrity (checksum validation)
- Execute skill in sandboxed environment
- Capture output and errors
- Enforce resource limits (CPU, memory, timeout)
- Return structured results

**Skill Execution Flow:**
```mermaid
flowchart TD
    A[Email Received] --> B[Load Skill]
    B --> C{Skill Valid?}
    C -->|Yes| D[Execute in Sandbox]
    C -->|No| E[Return Error]
    D --> F{Success?}
    F -->|Yes| G[Return Results]
    F -->|No| H[Capture Error]
    G --> I[Send Email Response]
    H --> I
    E --> I
```

**Skill Interface:**
```typescript
interface Skill {
  id: string
  name: string
  version: string
  code: string | Buffer          // Executable code
  language: 'javascript' | 'python' | 'bash'
  runtime: 'node' | 'python3' | 'sh'
  dependencies: Dependency[]
  permissions: Permission[]
  config: SkillConfig
}

interface SkillConfig {
  maxRuntimeMs: number
  maxMemoryMb: number
  maxCpuPercent: number
  allowNetwork: boolean
  allowedHosts: string[]
  environment: Record<string, string>
}
```

### 4. Skill Registry Service

**Responsibilities:**
- Store skill metadata and code
- Version management (multiple versions per skill)
- Skill verification and integrity checks
- Permission management
- Usage analytics

**Storage Schema:**
```sql
CREATE TABLE skills (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  version VARCHAR(50) NOT NULL,
  code BYTEA NOT NULL,
  checksum VARCHAR(64) NOT NULL,
  language VARCHAR(20) NOT NULL,
  runtime VARCHAR(20) NOT NULL,
  config JSONB,
  permissions JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE skill_versions (
  id UUID PRIMARY KEY,
  skill_id UUID REFERENCES skills(id),
  version VARCHAR(50) NOT NULL,
  code BYTEA NOT NULL,
  checksum VARCHAR(64) NOT NULL,
  changelog TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 5. Claude SDK Integration

**Responsibilities:**
- Create Claude client instances per agent
- Stream responses for real-time email composition
- Tool use (call external APIs from skills)
- Manage context and memory
- Handle rate limits and retries

**Agent Configuration:**
```typescript
interface ClaudeConfig {
  apiKey: string
  model: 'claude-3-5-sonnet' | 'claude-3-opus'
  maxTokens: number
  temperature: number
  topK: number
  topP: number
  streaming: boolean
}

interface AgentSession {
  id: string
  agent: Agent
  claudeClient: ClaudeSDK
  context: ConversationContext
  messages: Message[]
  lastActivity: Date
}
```

## Communication Flow

### Customer → Agent (Email)

```mermaid
sequenceDiagram
    participant C as Customer
    participant E as Email
    participant G as Gateway
    participant A as AgentManager
    participant S as SkillRuntime
    participant Claude as ClaudeSDK

    C->>E: Send email to agent@example.com
    E->>G: Poll and receive email
    G->>A: Route to matching agent
    A->>Claude: Create Claude session
    Claude->>Claude: Process email content
    Claude->>S: Load and execute skill
    S->>S: Execute code in sandbox
    S->>Claude: Return skill results
    Claude->>A: Compose email response
    A->>E: Send response email
    E->>C: Customer receives response
```

## Data Flow

### Email Processing Pipeline

```
┌──────────┐
│  Customer │
│   Email  │
└────┬─────┘
     │
     ▼
┌──────────────────┐
│  Email Gateway  │
│  - Parse      │
│  - Extract    │
│  - Queue      │
└────┬─────────┘
     │
     ▼
┌──────────────────┐
│  Agent Manager  │
│  - Route      │
│  - Context    │
└────┬─────────┘
     │
     ▼
┌──────────────────┐
│  Claude SDK     │
│  - Analyze   │
│  - Compose   │
└────┬─────────┘
     │
     ▼
┌──────────────────┐
│  Skill Runtime  │
│  - Execute    │
└────┬─────────┘
     │
     ▼
┌──────────────────┐
│  Response     │
└────┬─────────┘
     │
     ▼
  Customer Email
```

## Security Model

### Agent Isolation

```typescript
class AgentIsolation {
  private agentId: string;
  private workspace: string;  // Isolated directory
  private resourceLimits: {
    cpu: number;      // e.g., 0.5 cores
    memory: number;   // e.g., 256MB
    timeout: number;  // e.g., 30000ms
  };

  async executeSkill(skill: Skill): Promise<Result> {
    // Create isolated process
    const process = await this.createIsolatedProcess(skill);

    // Enforce limits
    this.enforceLimits(process, this.resourceLimits);

    // Capture output
    const result = await this.captureOutput(process);

    // Cleanup
    await this.cleanupWorkspace(this.workspace);

    return result;
  }
}
```

### Skill Verification

**Checksum Validation:**
```typescript
function verifySkillIntegrity(skill: Skill): boolean {
  const computedChecksum = crypto
    .createHash('sha256')
    .update(skill.code)
    .digest('hex');

  return computedChecksum === skill.checksum;
}
```

**Permission System:**
```typescript
interface Permission {
  type: 'network' | 'file' | 'env' | 'external_api';
  value: string;        // e.g., 'https://api.example.com' or '/data/*'
  reason: string;
}

function validatePermissions(
  skill: Skill,
  action: string
): boolean {
  const required = skill.permissions.filter(p => p.type === action);
  return required.every(p => isAllowed(p, action));
}
```

## Scalability

### Horizontal Scaling

```yaml
# Docker Compose
services:
  email-gateway:
    deploy:
      replicas: 3

  agent-manager:
    deploy:
      replicas: 5

  skill-runtime:
    deploy:
      replicas: 10
```

### Caching Strategy

```typescript
// Redis caching for performance
interface CacheStrategy {
  // Agent sessions
  agentSession(agentId: string, ttl: 3600): Session;

  // Skill execution results
  skillResult(skillId: string, input: string, ttl: 300): Result;

  // Email routing cache
  agentRoute(emailHash: string, ttl: 600): AgentId;
}
```

## Error Handling

### Retry Logic

```typescript
interface RetryConfig {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

async function executeWithRetry<T>(
  operation: () => Promise<T>,
  config: RetryConfig
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < config.maxAttempts) {
        const delay = Math.min(
          config.baseDelayMs * Math.pow(config.backoffMultiplier, attempt - 1),
          config.maxDelayMs
        );
        await sleep(delay);
      }
    }
  }

  throw lastError;
}
```

### Circuit Breaker

```typescript
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime?: Date;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'closed') {
      throw new Error('Circuit breaker is open');
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure(error);
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    if (this.state === 'half-open') {
      this.state = 'open';
    }
  }

  private onFailure(error: Error) {
    this.failures++;
    this.lastFailureTime = new Date();

    if (this.failures >= 5) {
      this.state = 'closed';
      setTimeout(() => {
        this.state = 'half-open';
      }, 60000); // 1 minute
    }
  }
}
```

## Monitoring

### Metrics to Track

```typescript
interface Metrics {
  // Email Processing
  emailsReceived: number;
  emailsProcessed: number;
  avgProcessingTimeMs: number;
  queueSize: number;

  // Agent Performance
  agentsActive: number;
  totalConversations: number;
  avgResponseTimeMs: number;
  errorRate: number;

  // Skill Execution
  skillsExecuted: number;
  avgExecutionTimeMs: number;
  successRate: number;
  timeoutRate: number;
  resourceUsage: {
    avgCpuPercent: number;
    avgMemoryMb: number;
  };

  // Claude API
  apiCalls: number;
  tokensUsed: number;
  streamingLatencyMs: number;
}
```

## Deployment Architecture

```
                      ┌─────────────────┐
                      │  CDN / LB      │
                      └────┬──────┘
                           │
                           ▼
              ┌──────────────────────────────────────┐
              │           Reverse Proxy / WAF      │
              └──────────────────────────────────────┘
                           │
                           ▼
              ┌──────────────────────────────────────┐
              │            Application Cluster       │
              │  - 3x Email Gateway              │
              │  - 3x Agent Manager              │
              │  - 5x Skill Runtime              │
              │  - 1x Skill Registry              │
              └──────────────────────────────────────┘
                           │
              ┌──────────────────────────────────────┐
              │         Data Layer                  │
              │  - PostgreSQL Cluster               │
              │  - Redis Cluster                  │
              └──────────────────────────────────────┘
```

## Summary

This architecture provides:
- ✅ Scalable microservices
- ✅ Type-safe TypeScript codebase
- ✅ Secure skill execution
- ✅ Reliable email processing
- ✅ Claude SDK integration
- ✅ Production-ready observability
- ✅ Cost-effective resource usage
