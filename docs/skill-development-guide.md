# Skill Development Guide

## Overview

Skills are executable code packages that agents can call to perform specific tasks. They run in a sandboxed environment and return structured results.

## Skill Requirements

### 1. Code Integrity

**Checksum Validation:**
```typescript
import crypto from 'crypto';

function generateChecksum(code: string | Buffer): string {
  return crypto
    .createHash('sha256')
    .update(code)
    .digest('hex');
}

interface Skill {
  code: string | Buffer;
  checksum: string;  // Must match computed checksum
  version: string;
}
```

**Validation on Upload:**
```typescript
async function uploadSkill(skill: Skill): Promise<UploadResult> {
  // Compute checksum
  const computed = generateChecksum(skill.code);
  const valid = computed === skill.checksum;

  if (!valid) {
    throw new Error('Skill code integrity check failed');
  }

  // Store with verification
  await skillRegistry.save(skill);
  return { success: true, skillId: skill.id };
}
```

### 2. Runtime Environments

Supported runtimes:

| Runtime | Language | Use Case | Limitations |
|---------|----------|----------|-------------|
| `node` | JavaScript/TypeScript | Web scraping, API calls, data processing | No native modules |
| `python3` | Python 3 | Data analysis, ML, scientific computing | Requires virtualenv |
| `sh` | Bash Script | System operations, file manipulation | Basic only |

**Runtime Configuration:**
```typescript
interface RuntimeConfig {
  runtime: 'node' | 'python3' | 'sh';

  // Node.js
  nodeVersion?: string;           // e.g., '20.11.0'
  nodeModules?: string[];        // Allow specific npm packages

  // Python
  pythonVersion?: string;         // e.g., '3.11'
  pipPackages?: string[];          // Allow specific pip packages
  virtualEnv?: boolean;           // Create isolated virtualenv

  // Shell
  shellPath?: string;            // e.g., '/bin/bash'
}
```

### 3. Permissions Model

**Fine-Grained Control:**
```typescript
type PermissionType =
  | 'network_http'      // HTTP requests to specific domains
  | 'network_https'     // HTTPS requests to specific domains
  | 'network_any'       // Any network access
  | 'file_read'        // Read from specified paths
  | 'file_write'       // Write to specified paths
  | 'env_read'         // Read environment variables
  | 'env_write'        // Set environment variables
  | 'external_api'      // Call external APIs
  | 'docker'           // Run Docker containers
  | 'database'         // Database access;

interface Permission {
  type: PermissionType;
  value: string;
  description: string;
  reason: string;  // Why this permission is needed
}

interface SkillPermissions {
  network?: Permission[];
  file?: Permission[];
  env?: Permission[];
  external?: Permission[];
  docker?: Permission[];
  database?: Permission[];
}
```

**Permission Enforcement:**
```typescript
class PermissionEnforcer {
  private allowedPermissions: Permission[];

  constructor(permissions: Permission[]) {
    this.allowedPermissions = permissions;
  }

  validate(requested: Permission[]): boolean {
    return requested.every(req => this.isAllowed(req));
  }

  isAllowed(permission: Permission): boolean {
    return this.allowedPermissions.some(allowed =>
      allowed.type === permission.type &&
      this.matchesPattern(allowed.value, permission.value)
    );
  }

  private matchesPattern(pattern: string, value: string): boolean {
    // Exact match or regex pattern
    if (pattern === '*') return true;
    if (pattern.includes('*')) {
      const regex = pattern.replace('*', '.*');
      return new RegExp(regex).test(value);
    }
    return pattern === value;
  }
}
```

### 4. Resource Limits

**Prevent Abuse and Ensure Stability:**
```typescript
interface ResourceLimits {
  maxRuntimeMs: number;      // Max execution time
  maxMemoryMb: number;       // Max RAM usage
  maxCpuPercent: number;      // Max CPU usage
  maxDiskMb: number;          // Max disk I/O
  maxNetworkRequests: number;   // Max API calls
  maxOutputSize: number;       // Max response size (bytes)
}

interface RuntimeEnvironment {
  cpuLimit: number;           // CPU quota (0.1 to 1.0 cores)
  memoryLimit: number;         // Memory quota (16MB to 1024MB)
  timeoutMs: number;           // Hard timeout
  networkPolicy: 'allow' | 'deny' | 'restricted';
}

// Enforce with cgroups (Linux)
function setResourceLimits(pid: number, limits: ResourceLimits) {
  const cgroupPath = `/sys/fs/cgroup/user.slice/agent-${pid}/`;

  // Memory limit
  fs.writeFileSync(
    `${cgroupPath}/memory.max`,
    `${limits.maxMemoryMb * 1024 * 1024}`
  );

  // CPU limit
  const cpuQuota = Math.floor(100000 * limits.maxCpuPercent);
  fs.writeFileSync(
    `${cgroupPath}/cpu.max`,
    `${cpuQuota.toString()}`
  );

  // Timeout via process supervision
  setTimeout(() => {
    process.kill(pid, 'SIGKILL');
  }, limits.maxRuntimeMs);
}
```

### 5. Input/Output Interface

**Standardized Format:**
```typescript
interface SkillInput {
  emailMessage: EmailMessage;
  context: ConversationContext;
  parameters: Record<string, any>;
  agentContext: AgentContext;
}

interface SkillOutput {
  success: boolean;
  result?: any;
  error?: {
    code: string;
    message: string;
    details: any;
  };
  metrics: {
    runtimeMs: number;
    cpuUsed: number;
    memoryUsedMb: number;
    networkCalls: number;
  };
  logs?: string[];
  attachments?: SkillAttachment[];
}
```

**Email Output Format:**
```typescript
function formatEmailResponse(
  output: SkillOutput,
  agent: Agent
): EmailMessage {
  const content = formatOutputToText(output);
  const html = formatOutputToHtml(output);

  return {
    to: agent.lastEmailFrom,
    subject: `Re: ${agent.lastEmailSubject}`,
    text: content,
    html: html,
    attachments: output.attachments || [],
    inReplyTo: agent.lastEmailId
  };
}
```

## Skill Development Workflow

### Step 1: Define Skill

```typescript
// skill.json
{
  "id": "skill-001",
  "name": "Order Lookup",
  "version": "1.0.0",
  "description": "Look up order status from database",
  "language": "node",
  "runtime": "node",
  "dependencies": [
    {
      "name": "pg",
      "version": "8.11.0"
    }
  ],
  "permissions": {
    "database": [
      {
        "type": "database",
        "value": "orders",
        "description": "Read order data",
        "reason": "Customer order tracking"
      }
    ]
  },
  "config": {
    "maxRuntimeMs": 30000,
    "maxMemoryMb": 256,
    "maxCpuPercent": 50
  },
  "entryPoint": "src/index.ts",
  "code": "base64-encoded-code"
}
```

### Step 2: Implement Skill

**Node.js Example:**
```typescript
// src/index.ts
import { Pool } from 'pg';
import type { SkillInput, SkillOutput } from '@types/skill-runtime';

export async function execute(input: SkillInput): Promise<SkillOutput> {
  const startTime = Date.now();

  try {
    // Extract parameters
    const orderId = input.parameters?.orderId;

    if (!orderId) {
      throw new Error('Missing orderId parameter');
    }

    // Connect to database
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL
    });

    // Query order
    const result = await pool.query(
      'SELECT * FROM orders WHERE id = $1',
      [orderId]
    );

    await pool.end();

    return {
      success: true,
      result: {
        order: result.rows[0]
      },
      metrics: {
        runtimeMs: Date.now() - startTime,
        cpuUsed: 25,      // Measured
        memoryUsedMb: 64,
        networkCalls: 1
      }
    };

  } catch (error) {
    return {
      success: false,
      error: {
        code: 'DB_QUERY_ERROR',
        message: error.message,
        details: { orderId }
      },
      metrics: {
        runtimeMs: Date.now() - startTime
      }
    };
  }
}
```

**Python Example:**
```python
# src/main.py
import sys
import json
import requests

def execute(input_data: dict) -> dict:
    """
    Main entry point for skill execution
    """
    start_time = time.time()

    try:
        # Extract parameters
        api_key = input_data['agentContext'].get('apiKey')

        if not api_key:
            raise ValueError('Missing API key')

        # Make external API call
        response = requests.get(
            'https://api.example.com/data',
            headers={'Authorization': f'Bearer {api_key}'}
        )

        data = response.json()

        return {
            'success': True,
            'result': data,
            'metrics': {
                'runtime_ms': int((time.time() - start_time) * 1000)
            }
        }

    except Exception as e:
        return {
            'success': False,
            'error': {
                'code': 'API_ERROR',
                'message': str(e)
            },
            'metrics': {
                'runtime_ms': int((time.time() - start_time) * 1000)
            }
        }

if __name__ == '__main__':
    # Read input from stdin
    input_data = json.load(sys.stdin)
    output = execute(input_data)
    print(json.dumps(output))
```

**Bash Example:**
```bash
#!/bin/bash
set -e  # Exit on error

# Read input
INPUT=$(cat)

# Extract parameters
ORDER_ID=$(echo "$INPUT" | jq -r '.parameters.orderId')

# Execute command
curl -s "https://api.example.com/orders/$ORDER_ID" \
  -H "Authorization: Bearer $API_KEY" \
  -o output.json

# Return success
echo "{\"success\":true,\"result\":$(cat output.json)}"
```

### Step 3: Package Skill

```bash
# Bundle code and metadata
cd my-skill

# Encode code
CODE=$(base64 -w 0 src/index.ts)

# Create skill package
cat > skill.json << EOF
{
  "id": "skill-001",
  "name": "Order Lookup",
  "version": "1.0.0",
  "description": "Look up order status from database",
  "language": "node",
  "runtime": "node",
  "dependencies": [
    {"name": "pg", "version": "8.11.0"}
  ],
  "permissions": {
    "database": [
      {"type": "database", "value": "orders"}
    ]
  },
  "config": {
    "maxRuntimeMs": 30000,
    "maxMemoryMb": 256
  },
  "entryPoint": "src/index.ts",
  "code": "$CODE"
}
EOF

# Create archive
tar czf skill-1.0.0.tar.gz \
  --format=ustar \
  skill.json src/

# Generate checksum
CHECKSUM=$(shasum -a 256 skill-1.0.0.tar.gz | cut -d' ' -f1)

echo "Package created: skill-1.0.0.tar.gz"
echo "Checksum: $CHECKSUM"
```

### Step 4: Upload Skill

```bash
# Upload to skill registry
curl -X POST \
  -H "Authorization: Bearer $REGISTRY_API_KEY" \
  -F "package=@skill-1.0.0.tar.gz" \
  -F "checksum=$CHECKSUM" \
  https://registry.example.com/skills

# Response: {"success":true,"skillId":"skill-001","version":"1.0.0"}
```

### Step 5: Test Skill

```typescript
// Test suite
import { describe, it, expect } from '@jest/globals';

describe('Order Lookup Skill', () => {
  it('should return order data', async () => {
    const mockInput: SkillInput = {
      emailMessage: { text: 'Check order #12345' },
      context: {},
      parameters: { orderId: '12345' }
    };

    const result = await execute(mockInput);

    expect(result.success).toBe(true);
    expect(result.result.order.id).toBe('12345');
  });

  it('should handle missing orderId', async () => {
    const mockInput: SkillInput = {
      emailMessage: { text: 'Check order' },
      context: {},
      parameters: {}
    };

    const result = await execute(mockInput);

    expect(result.success).toBe(false);
    expect(result.error.code).toBe('MISSING_PARAMETER');
  });
});
```

## Best Practices

### 1. Error Handling

```typescript
async function safeExecute(input: SkillInput): Promise<SkillOutput> {
  try {
    // Validate input
    validateInput(input);

    // Execute
    const result = await execute(input);

    // Validate output
    validateOutput(result);

    return result;

  } catch (error) {
    // Log error
    console.error('Skill execution error:', error);

    // Return structured error
    return {
      success: false,
      error: {
        code: error.name || 'UNKNOWN_ERROR',
        message: error.message,
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      metrics: {
        runtimeMs: 0
      }
    };
  }
}
```

### 2. Security

**Input Sanitization:**
```typescript
function sanitizeInput(input: any): any {
  if (typeof input === 'string') {
    // Remove dangerous characters
    return input
      .replace(/[<>]/g, '')
      .substring(0, 10000);  // Limit length
  }

  if (typeof input === 'object') {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === 'string') {
        sanitized[key] = sanitizeInput(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }
}
```

**Output Sanitization:**
```typescript
function sanitizeOutput(output: SkillOutput): SkillOutput {
  if (output.result) {
    // Remove sensitive data
    if (output.result.password) {
      delete output.result.password;
    }
    if (output.result.apiKey) {
      delete output.result.apiKey;
    }

    // Limit output size
    const json = JSON.stringify(output);
    if (json.length > 1000000) {  // 1MB
      throw new Error('Output too large');
    }
  }

  return output;
}
```

### 3. Performance

**Caching:**
```typescript
interface SkillCache {
  get(key: string): Promise<any>;
  set(key: string, value: any, ttl?: number): Promise<void>;
  del(key: string): Promise<void>;
}

// Expensive operations should cache results
async function cachedLookup(orderId: string): Promise<Order> {
  // Check cache first
  const cached = await cache.get(`order:${orderId}`);
  if (cached) {
    return cached;
  }

  // Execute and cache
  const result = await executeLookup(orderId);
  await cache.set(`order:${orderId}`, result, 3600); // 1 hour TTL

  return result;
}
```

**Batching:**
```typescript
// Process multiple requests in batch
async function batchProcess(items: string[]): Promise<Result[]> {
  const batchSize = 10;
  const batches = [];

  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }

  // Process batches in parallel
  const results = await Promise.all(
    batches.map(batch => Promise.all(batch.map(processItem)))
  );

  return results.flat();
}
```

### 4. Testing

```typescript
// Integration tests
import { createTestClient } from '@claude-ai/sdk';

describe('Integration Tests', () => {
  it('should process email and send response', async () => {
    const client = createTestClient();

    // Simulate email
    const email = {
      from: 'customer@example.com',
      subject: 'Order Status',
      text: 'Check order #12345'
    };

    // Process
    const response = await client.processEmail(email);

    // Verify
    expect(response.subject).toContain('Re: Order Status');
    expect(response.text).toContain('Order #12345');
  });
});
```

## Debugging

### Local Testing

```bash
# Test skill locally
cd my-skill

# Create test input
echo '{"emailMessage":{"text":"Test"},"parameters":{"orderId":"12345"}}' > test-input.json

# Execute with runtime
node src/index.js < test-input.json

# Or with Docker
docker run --rm \
  -v $(pwd):/workspace \
  -w /workspace \
  -e INPUT=$(cat test-input.json) \
  skill-runtime:latest
```

### Logging

```typescript
interface SkillLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
  debug(message: string, data?: any): void;
}

// Structured logging
class StructuredLogger implements SkillLogger {
  private log(level: string, message: string, data?: any) {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      message,
      skillId: process.env.SKILL_ID,
      data
    }));
  }

  info(message: string): void {
    this.log('info', message);
  }

  error(message: string): void {
    this.log('error', message);
  }
}
```

## Deployment

### Version Management

```typescript
// Semantic versioning
interface SkillVersion {
  major: number;
  minor: number;
  patch: number;
  prerelease?: string;
}

function bumpVersion(
  current: SkillVersion,
  type: 'major' | 'minor' | 'patch'
): SkillVersion {
  switch (type) {
    case 'major':
      return { ...current, major: current.major + 1, minor: 0, patch: 0 };
    case 'minor':
      return { ...current, minor: current.minor + 1, patch: 0 };
    case 'patch':
      return { ...current, patch: current.patch + 1 };
  }
}
```

### Rollback Strategy

```typescript
class SkillRollback {
  private versions: Map<string, SkillVersion[]> = new Map();

  async deploy(skill: Skill): Promise<void> {
    // Store current version
    const current = this.versions.get(skill.id) || [];
    await this.versions.set(skill.id, [...current, skill.version]);

    // Activate new version
    await this.activateVersion(skill.id, skill.version);
  }

  async rollback(skillId: string, version: string): Promise<void> {
    const versions = this.versions.get(skillId);
    const rollbackTo = versions?.find(v => v.version === version);

    if (!rollbackTo) {
      throw new Error('Version not found');
    }

    await this.activateVersion(skillId, version);
  }
}
```

## Summary

Skills provide:
- ✅ Executable, verified code
- ✅ Sandboxed execution
- ✅ Resource limits
- ✅ Permission system
- ✅ Version management
- ✅ Comprehensive testing
- ✅ Production-ready deployment

Follow this guide to build stable, secure agent skills!
