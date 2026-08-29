export type AgentEvent =
  | { type: 'status'; message: string; timestamp: number }
  | { type: 'tool_start'; tool: string; input?: unknown; timestamp: number }
  | { type: 'tool_end'; tool: string; output?: unknown; timestamp: number }
  | { type: 'file_changed'; path: string; operation: 'write' | 'edit' | 'delete' | 'create_dir'; timestamp: number }
  | { type: 'command'; command: string; stdout?: string; stderr?: string; exitCode?: number; timestamp: number }
  | { type: 'error'; message: string; recoverable?: boolean; timestamp: number }
  | { type: 'preview'; url: string; timestamp: number }
  | { type: 'complete'; message: string; timestamp: number }
  | { type: 'thinking'; message: string; timestamp: number };

export interface Project {
  id: string;
  name: string;
  userPrompt: string;
  sandboxId: string | null;
  sandboxName: string | null;
  previewUrl: string | null;
  status: 'idle' | 'running' | 'building' | 'error' | 'complete';
  createdAt: number;
  updatedAt: number;
  messages: AgentEvent[];
  gitRepo?: string;
  gitBranch?: string;
}

export interface AgentConfig {
  maxIterations: number;
  maxToolCalls: number;
  maxExecutionTimeMs: number;
  model: string;
}

export interface SandboxConfig {
  timeout: number;
  image?: string;
  ports?: number[];
}
