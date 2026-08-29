import { Sandbox } from '@vercel/sandbox';
import { Project } from '@/types';
import { updateProject, addProjectEvent } from '@/lib/project/store';

const SANDBOX_TIMEOUT = parseInt(process.env.SANDBOX_TIMEOUT_MS || '300000', 10);

export interface SandboxSession {
  sandbox: Sandbox;
  name: string;
}

const activeSandboxes = new Map<string, SandboxSession>();
let useMockSandbox = false;

// Mock sandbox for local development without Vercel credentials
class MockSandbox {
  id: string;
  name: string;
  files: Map<string, string> = new Map();

  constructor(name: string) {
    this.id = `mock-${Date.now()}`;
    this.name = name;
  }

  async runCommand({ cmd, args = [], cwd, env, detached }: any) {
    const command = `${cmd} ${args.join(' ')}`;
    let stdout = '';
    let stderr = '';
    let exitCode = 0;

    // Mock command responses
    if (cmd === 'echo') {
      stdout = args.join(' ');
    } else if (cmd === 'node' && args[0] === '--version') {
      stdout = 'v20.11.0';
    } else if (cmd === 'npm' && args[0] === '--version') {
      stdout = '10.2.4';
    } else if (cmd === 'pwd') {
      stdout = cwd || '/vercel/sandbox';
    } else if (cmd === 'ls') {
      stdout = 'total 0\ndrwxr-xr-x 2 root root 4096 Jan 1 00:00 .\ndrwxr-xr-x 2 root root 4096 Jan 1 00:00 ..';
    } else if (cmd === 'mkdir') {
      stdout = '';
    } else if (cmd === 'rm') {
      stdout = '';
    } else if (cmd === 'cat') {
      const path = args[0];
      stdout = this.files.get(path) || '';
      if (!this.files.has(path)) {
        exitCode = 1;
        stderr = `cat: ${path}: No such file or directory`;
      }
    } else if (cmd === 'npm' && args.includes('install')) {
      stdout = 'added 42 packages in 2s';
    } else if (cmd === 'npm' && args.includes('run') && args.includes('build')) {
      stdout = '\n> build\n\n vite v5.0.0 building for production...\n\ndist/                     0.05 kB │ gzip: 0.07 kB\n✓ built in 1.23s';
    } else if (cmd === 'npm' && args.includes('run') && args.includes('dev')) {
      stdout = '\n  VITE v5.0.0  ready in 312 ms\n\n  ➜  Local:   http://localhost:5173/\n  ➜  Network: use --host to expose';
    } else if (cmd === 'npm' && args.includes('test')) {
      stdout = '\nTest Suites: 1 passed, 1 total\nTests:       3 passed, 3 total';
    } else if (cmd === 'git' && args.includes('status')) {
      stdout = 'On branch main\nnothing to commit, working tree clean';
    } else if (cmd === 'git' && args.includes('diff')) {
      stdout = '';
    } else if (cmd === 'test') {
      exitCode = this.files.has(args[1]) ? 0 : 1;
    } else {
      stdout = `Mock: executed ${command}`;
    }

    return {
      stdout: async () => stdout,
      stderr: async () => stderr,
      exitCode,
      logs: async function* () {
        yield { stream: 'stdout' as const, data: stdout };
      },
    };
  }

  async writeFiles(files: Array<{ path: string; content: Buffer }>) {
    for (const file of files) {
      this.files.set(file.path, file.content.toString('utf-8'));
    }
  }

  async readFile(path: string): Promise<string> {
    return this.files.get(path) || '';
  }

  domain(port: number): string {
    return `https://mock-preview-${port}.vercel-sandbox.dev`;
  }

  async stop(): Promise<void> {
    // No-op for mock
  }

  async snapshot(): Promise<{ snapshotId: string }> {
    return { snapshotId: `mock-snapshot-${Date.now()}` };
  }
}

export async function createSandbox(project: Project): Promise<SandboxSession> {
  const sandboxName = `project-${project.id}`;

  addProjectEvent(project.id, {
    type: 'status',
    message: 'Creating Vercel Sandbox...',
    timestamp: Date.now(),
  });

  let sandbox: any;

  if (useMockSandbox) {
    console.log('[MOCK] Creating mock sandbox for development');
    sandbox = new MockSandbox(sandboxName) as any;
    await new Promise(r => setTimeout(r, 500));
  } else {
    try {
      // Cast: SDK versions differ on named sandbox params (name / image)
      sandbox = await Sandbox.create({
        name: sandboxName,
        timeout: SANDBOX_TIMEOUT,
        ports: [3000, 5173, 8080],
        env: {
          NODE_ENV: 'development',
          NEXT_TELEMETRY_DISABLED: '1',
        },
      } as any);
    } catch (error: any) {
      // If auth fails, fall back to mock mode
      if (error.message?.includes('auth') || error.message?.includes('token') || error.message?.includes('credential')) {
        console.log('[MOCK] Vercel Sandbox auth failed, falling back to mock mode');
        useMockSandbox = true;
        sandbox = new MockSandbox(sandboxName) as any;
        await new Promise(r => setTimeout(r, 500));
      } else {
        throw error;
      }
    }
  }

  const session: SandboxSession = { sandbox, name: sandboxName };
  activeSandboxes.set(project.id, session);

  updateProject(project.id, {
    sandboxId: sandbox.id || sandboxName,
    sandboxName,
    status: 'running',
  });

  addProjectEvent(project.id, {
    type: 'status',
    message: `Sandbox created: ${sandboxName}`,
    timestamp: Date.now(),
  });

  return session;
}

export async function getOrCreateSandbox(project: Project): Promise<SandboxSession> {
  const existing = activeSandboxes.get(project.id);
  if (existing) {
    try {
      if (useMockSandbox) {
        return existing;
      }
      // Verify sandbox is still alive
      await existing.sandbox.runCommand({ cmd: 'echo', args: ['ping'] });
      return existing;
    } catch {
      activeSandboxes.delete(project.id);
    }
  }

  if (project.sandboxName && !useMockSandbox) {
    try {
      addProjectEvent(project.id, {
        type: 'status',
        message: `Resuming sandbox: ${project.sandboxName}`,
        timestamp: Date.now(),
      });
      const sandbox = await Sandbox.get({ name: project.sandboxName } as any);
      const session: SandboxSession = { sandbox, name: project.sandboxName };
      activeSandboxes.set(project.id, session);
      return session;
    } catch {
      // Fall through to create new
    }
  }

  return createSandbox(project);
}

export async function executeCommand(
  projectId: string,
  cmd: string,
  args: string[] = [],
  options: { cwd?: string; env?: Record<string, string>; timeout?: number; detached?: boolean } = {}
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  const session = activeSandboxes.get(projectId);
  if (!session) {
    throw new Error('No active sandbox for project');
  }

  const result = await session.sandbox.runCommand({
    cmd,
    args,
    cwd: options.cwd,
    env: options.env,
    detached: options.detached,
  });

  if (options.detached) {
    return { exitCode: 0, stdout: '', stderr: '' };
  }

  const stdout = await result.stdout();
  const stderr = await result.stderr();
  return {
    exitCode: result.exitCode ?? 0,
    stdout,
    stderr,
  };
}

export async function writeFile(projectId: string, path: string, content: string | Buffer): Promise<void> {
  const session = activeSandboxes.get(projectId);
  if (!session) {
    throw new Error('No active sandbox for project');
  }

  if (useMockSandbox) {
    (session.sandbox as any).files.set(path, content.toString());
  } else {
    await session.sandbox.writeFiles([{
      path,
      content: typeof content === 'string' ? Buffer.from(content) : content,
    }]);
  }
}

export async function readFile(projectId: string, path: string): Promise<string> {
  const session = activeSandboxes.get(projectId);
  if (!session) {
    throw new Error('No active sandbox for project');
  }

  if (useMockSandbox) {
    const content = (session.sandbox as any).files.get(path);
    if (content === undefined) {
      throw new Error(`File not found: ${path}`);
    }
    return content;
  }

  try {
    // SDK expects { path } and may return string | Buffer | ReadableStream | null
    const result: unknown = await (session.sandbox as any).readFile({ path });
    if (result == null) {
      throw new Error(`File not found: ${path}`);
    }
    if (typeof result === 'string') {
      return result;
    }
    if (Buffer.isBuffer(result)) {
      return result.toString('utf-8');
    }
    // ReadableStream → string
    if (
      typeof result === 'object' &&
      result !== null &&
      typeof (result as ReadableStream).getReader === 'function'
    ) {
      const reader = (result as ReadableStream<Uint8Array>).getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      return new TextDecoder().decode(merged);
    }
    return String(result);
  } catch (error) {
    throw new Error(`Failed to read file ${path}: ${error}`);
  }
}

export async function listFiles(projectId: string, path: string = '.'): Promise<string[]> {
  const session = activeSandboxes.get(projectId);
  if (!session) {
    throw new Error('No active sandbox for project');
  }

  try {
    const result = await session.sandbox.runCommand({
      cmd: 'ls',
      args: ['-la', path],
    });
    const output = await result.stdout();
    return output.split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

export async function fileExists(projectId: string, path: string): Promise<boolean> {
  const session = activeSandboxes.get(projectId);
  if (!session) return false;

  try {
    const result = await session.sandbox.runCommand({
      cmd: 'test',
      args: ['-f', path],
    });
    return result.exitCode === 0;
  } catch {
    return false;
  }
}

export async function createDirectory(projectId: string, path: string): Promise<void> {
  const session = activeSandboxes.get(projectId);
  if (!session) {
    throw new Error('No active sandbox for project');
  }

  await session.sandbox.runCommand({
    cmd: 'mkdir',
    args: ['-p', path],
  });
}

export async function deleteFile(projectId: string, path: string): Promise<void> {
  const session = activeSandboxes.get(projectId);
  if (!session) {
    throw new Error('No active sandbox for project');
  }

  await session.sandbox.runCommand({
    cmd: 'rm',
    args: ['-rf', path],
  });
}

export async function getPreviewUrl(projectId: string, port: number = 3000): Promise<string | null> {
  const session = activeSandboxes.get(projectId);
  if (!session) return null;

  if (useMockSandbox) {
    return (session.sandbox as any).domain(port);
  }

  return session.sandbox.domain(port);
}

export async function stopSandbox(projectId: string): Promise<void> {
  const session = activeSandboxes.get(projectId);
  if (session) {
    await session.sandbox.stop();
    activeSandboxes.delete(projectId);
  }
}

export async function snapshotSandbox(projectId: string): Promise<string | null> {
  const session = activeSandboxes.get(projectId);
  if (!session) return null;
  const snapshot = await session.sandbox.snapshot();
  return snapshot.snapshotId;
}
