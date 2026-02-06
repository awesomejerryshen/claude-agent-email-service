// Skill Runtime - Sandbox execution for agent skills

import { Worker } from 'worker_threads';
import { v4 as uuidv4 } from 'uuid';
import Docker from 'dockerode';

// Types
interface SkillInput {
  skillId: string;
  skillVersion: string;
  code: string;
  language: 'node' | 'python3' | 'bash';
  parameters?: Record<string, any>;
  context?: any;
}

interface SkillOutput {
  success: boolean;
  result?: any;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metrics: {
    runtimeMs: number;
    cpuPercent: number;
    memoryUsedMb: number;
    networkCalls: number;
    outputSize: number;
  };
  logs?: string[];
  attachments?: {
    name: string;
    type: string;
    content: Buffer;
  }[];
}

interface SkillConfig {
  maxRuntimeMs: number;
  maxMemoryMb: number;
  maxCpuPercent: number;
  maxOutputSize: number;
  allowNetwork: boolean;
  allowedHosts: string[];
  environment: Record<string, string>;
}

interface ExecutionResult {
  success: boolean;
  output?: SkillOutput;
  containerId?: string;
}

export class SkillExecutor {
  private docker: Docker;
  private resourceLimits: Map<string, SkillConfig> = new Map();

  constructor() {
    this.docker = new Docker();
  }

  // Load skill configuration from database
  async loadSkillConfig(skillId: string): Promise<SkillConfig> {
    // In production, fetch from database
    // For now, return default config
    return {
      maxRuntimeMs: 30000,      // 30 seconds
      maxMemoryMb: 512,         // 512MB RAM
      maxCpuPercent: 70,        // 70% of one core
      maxOutputSize: 1048576,   // 1MB output
      allowNetwork: true,
      allowedHosts: ['*'],         // All hosts (in production, be restrictive)
      environment: {
        NODE_ENV: 'production',
        TIMEOUT: '30000',
        MEMORY_LIMIT: '512m'
      }
    };
  }

  // Validate skill before execution
  private validateSkill(input: SkillInput): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check code exists
    if (!input.code || input.code.length === 0) {
      errors.push('Skill code is empty or missing');
    }

    // Check language is supported
    const supportedLanguages = ['node', 'python3', 'bash'];
    if (!supportedLanguages.includes(input.language)) {
      errors.push(`Unsupported language: ${input.language}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  // Create isolated container for execution
  private async createExecutionContainer(
    input: SkillInput,
    config: SkillConfig
  ): Promise<ExecutionResult> {
    const containerName = `skill-exec-${uuidv4()}`;
    const skillId = input.skillId;

    // Prepare container configuration
    const containerConfig = {
      Image: this.getRuntimeImage(input.language),
      Env: [
        ...Object.entries(config.environment || {}).map(([k, v]) => `${k}=${v}`),
        'SKILL_ID=' + skillId,
        'SKILL_VERSION=' + input.skillVersion,
        'INPUT=' + JSON.stringify(input.parameters || {}),
        'CONTEXT=' + JSON.stringify(input.context || {})
      ],
      HostConfig: {
        Memory: config.maxMemoryMb * 1024 * 1024,  // Convert MB to bytes
        CpuShares: Math.floor(1024 * config.maxCpuPercent / 100),
        NetworkMode: config.allowNetwork ? 'bridge' : 'none'
      },
      Tty: false,
      AttachStdin: false,
      OpenStdin: false,
      StdinOnce: false
    };

    // Resource limits using cgroups
    const resources = {
      Memory: config.maxMemoryMb * 1024 * 1024,
      MemorySwap: 0,
      CpuShares: Math.floor(1024 * config.maxCpuPercent / 100),
      NanoCpus: 1,
      MemoryReservation: config.maxMemoryMb * 1024 * 512  // Soft limit
    };

    console.log(`[SkillExecutor] Creating container: ${containerName}`);
    console.log('[SkillExecutor] Image:', containerConfig.Image);
    console.log('[SkillExecutor] Resources:', resources);

    // Create container
    try {
      const container = await this.docker.createContainer({
        name: containerName,
        ...containerConfig,
        HostConfig: { Resources: resources }
      });

      // Start container
      await container.start();

      // Wait for completion
      const output = await this.containerOutput(container);

      // Cleanup
      await container.remove();

      return {
        success: true,
        output,
        containerId: container.id
      };
    } catch (error: any) {
      console.error('[SkillExecutor] Container error:', error);

      return {
        success: false,
        output: {
          success: false,
          error: {
            code: 'CONTAINER_ERROR',
            message: error.message,
            details: error
          },
          metrics: { runtimeMs: 0 }
        }
      };
    }
  }

  // Get Docker image for runtime
  private getRuntimeImage(language: string): string {
    switch (language) {
      case 'node':
        return 'node:20-alpine';  // Lightweight, fast start
      case 'python3':
        return 'python:3.11-slim';
      case 'bash':
        return 'alpine:latest';
      default:
        throw new Error(`Unsupported language: ${language}`);
    }
  }

  // Capture container output
  private async containerOutput(container: any): Promise<SkillOutput> {
    return new Promise((resolve, reject) => {
      const logs: string[] = [];
      const startTime = Date.now();

      container.attach(
        { stream: true, stdout: true, stderr: true, logs: true },
        (err, stream) => {
          if (err) {
            reject(err);
            return;
          }

          stream.on('data', (chunk: Buffer) => {
            const text = chunk.toString();
            logs.push(text);
            console.log(`[Skill ${container.id}] ${text.trim()}`);
          });

          stream.on('error', (err: Buffer) => {
            logs.push(`ERROR: ${err.toString()}`);
          });

          stream.on('end', () => {
            container.inspect((err, info) => {
              if (err) {
                reject(err);
                return;
              }

              const runtimeMs = Date.now() - startTime;

              try {
                // Parse output as JSON
                const outputLines = logs.join('').trim().split('\n');
                const lastLine = outputLines[outputLines.length - 1];
                const result = JSON.parse(lastLine);

                // Validate output size
                const jsonSize = JSON.stringify(result).length;
                if (jsonSize > 1048576) {  // 1MB
                  throw new Error('Output exceeds size limit');
                }

                resolve({
                  success: true,
                  result,
                  metrics: {
                    runtimeMs,
                    cpuPercent: this.estimateCpuUsage(info.State.Running || {}),
                    memoryUsedMb: this.estimateMemoryUsage(info.State.Running || {}),
                    networkCalls: this.countNetworkCalls(result),
                    outputSize: jsonSize
                  },
                  logs
                });
              } catch (parseError) {
                // Fallback if not valid JSON
                resolve({
                  success: true,
                  result: {
                    rawOutput: logs.join('\n')
                  },
                  metrics: {
                    runtimeMs,
                    cpuPercent: 50,
                    memoryUsedMb: 256,
                    networkCalls: 0,
                    outputSize: logs.join('\n').length
                  },
                  logs
                });
              }
            });
          });
        }
      );
    });
  }

  // Estimate resource usage
  private estimateCpuUsage(state: any): number {
    // Rough estimation based on container state
    // In production, use actual cgroup stats
    return 50; // Placeholder
  }

  private estimateMemoryUsage(state: any): number {
    // Rough estimation
    // In production, read from /sys/fs/cgroup/.../memory.usage_in_bytes
    return 256; // Placeholder MB
  }

  private countNetworkCalls(result: any): number {
    // Count external API calls in result
    if (!result || typeof result !== 'object') {
      return 0;
    }

    let count = 0;

    function countInObject(obj: any): number {
      if (typeof obj === 'object' && obj !== null) {
        Object.values(obj).forEach(val => {
          count += countInObject(val);
        });
      } else if (typeof obj === 'string') {
        // Simple heuristic: count API-like patterns
        const apiPatterns = [
          /fetch\s*\(/i,
          /axios\s*\(/i,
          /request\s*\(/i,
          /http/i,
          /https/i
        ];
        if (apiPatterns.some(pattern => pattern.test(obj))) {
          count++;
        }
      }
      return count;
    }

    return countInObject(result);
  }

  // Execute skill
  async execute(input: SkillInput): Promise<ExecutionResult> {
    const startTime = Date.now();

    console.log('[SkillExecutor] Executing skill:', input.skillId);

    // Validate
    const validation = this.validateSkill(input);
    if (!validation.valid) {
      return {
        success: false,
        output: {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: validation.errors
          },
          metrics: { runtimeMs: 0 }
        }
      };
    }

    // Load config
    const config = await this.loadSkillConfig(input.skillId);

    // Execute in container
    const result = await this.createExecutionContainer(input, config);

    const totalRuntime = Date.now() - startTime;

    console.log(`[SkillExecutor] Execution completed in ${totalRuntime}ms`);

    return result;
  }

  // Batch execution
  async executeBatch(inputs: SkillInput[]): Promise<ExecutionResult[]> {
    console.log(`[SkillExecutor] Executing ${inputs.length} skills in batch`);

    const batchSize = 3;
    const batches: SkillInput[][] = [];

    for (let i = 0; i < inputs.length; i += batchSize) {
      batches.push(inputs.slice(i, i + batchSize));
    }

    // Execute batches in parallel
    const results = await Promise.all(
      batches.map(batch => Promise.all(batch.map(input => this.execute(input))))
    );

    return results.flat();
  }

  // Health check
  async healthCheck(): Promise<{ healthy: boolean; details: any }> {
    try {
      // Check Docker daemon
      await this.docker.ping();
      return {
        healthy: true,
        details: {
          docker: 'connected',
          version: (await this.docker.version()).Version
        }
      };
    } catch (error) {
      return {
        healthy: false,
        details: {
          error: error.message
        }
      };
    }
  }
}

// Example usage
async function main() {
  const executor = new SkillExecutor();

  // Health check
  const health = await executor.healthCheck();
  console.log('Health check:', health);

  // Example execution
  const input: SkillInput = {
    skillId: 'skill-001-order-lookup',
    skillVersion: '1.0.0',
    code: 'console.log(JSON.stringify({order:"12345"}))',
    language: 'node',
    parameters: { orderId: '12345' }
  };

  const result = await executor.execute(input);
  console.log('Result:', result);
}

if (require.main === module) {
  main();
}
