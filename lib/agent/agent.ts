import { generateText, isStepCount, type ToolSet } from 'ai';
import { getModel, getModelName } from './openrouter';
import { CODING_AGENT_SYSTEM_PROMPT } from './system-prompt';
import { createSandboxTools } from './tools';
import { getOrCreateSandbox, stopSandbox, getPreviewUrl } from '@/lib/sandbox/manager';
import { getProject, updateProject, addProjectEvent } from '@/lib/project/store';
import type { Project, AgentEvent } from '@/types';

const MAX_ITERATIONS = parseInt(process.env.MAX_AGENT_ITERATIONS || '30', 10);
const MAX_TOOL_CALLS = parseInt(process.env.MAX_TOOL_CALLS || '100', 10);
const MAX_EXECUTION_TIME_MS = parseInt(process.env.MAX_EXECUTION_TIME_MS || '600000', 10);

export interface AgentRunOptions {
  projectId: string;
  userPrompt: string;
  onEvent: (event: AgentEvent) => void;
  signal?: AbortSignal;
}

export interface AgentRunResult {
  success: boolean;
  text: string;
  toolCalls: number;
  iterations: number;
  durationMs: number;
  previewUrl?: string;
}

export async function runAgent(options: AgentRunOptions): Promise<AgentRunResult> {
  const { projectId, userPrompt, onEvent, signal } = options;
  const startTime = Date.now();

  const project = getProject(projectId);
  if (!project) {
    throw new Error(`Project ${projectId} not found`);
  }

  // Ensure sandbox exists
  const session = await getOrCreateSandbox(project);
  let toolCallCount = 0;

  updateProject(projectId, { status: 'running' });

  onEvent({
    type: 'status',
    message: 'Agent starting...',
    timestamp: Date.now(),
  });

  try {
    const tools = createSandboxTools(projectId) as ToolSet;

    // Build conversation context
    const messages: any[] = [
      { role: 'system', content: CODING_AGENT_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ];

    // If this is a follow-up, include previous context
    if (project.messages.length > 0) {
      const previousContext = project.messages
        .filter(m => m.type === 'status' || m.type === 'error' || m.type === 'complete')
        .slice(-10)
        .map(m => {
          if (m.type === 'status') return `Previous status: ${m.message}`;
          if (m.type === 'error') return `Previous error: ${m.message}`;
          if (m.type === 'complete') return `Previous result: ${m.message}`;
          return '';
        })
        .filter(Boolean)
        .join('\n');

      if (previousContext) {
        messages.push({
          role: 'system',
          content: `Previous context from this project:\n${previousContext}`,
        });
      }
    }

    onEvent({
      type: 'thinking',
      message: 'Analyzing request and planning implementation...',
      timestamp: Date.now(),
    });

    const result = await generateText({
      model: getModel(),
      messages,
      tools,
      stopWhen: isStepCount(MAX_ITERATIONS),
      maxOutputTokens: 16000,
      temperature: 0.2,
    });

    const durationMs = Date.now() - startTime;

    // Count tool calls from result
    toolCallCount = result.toolCalls?.length || 0;

    // Check if we hit limits
    if (toolCallCount >= MAX_TOOL_CALLS) {
      onEvent({
        type: 'error',
        message: `Reached maximum tool calls (${MAX_TOOL_CALLS})`,
        recoverable: true,
        timestamp: Date.now(),
      });
    }

    if (durationMs >= MAX_EXECUTION_TIME_MS) {
      onEvent({
        type: 'error',
        message: `Reached maximum execution time (${MAX_EXECUTION_TIME_MS}ms)`,
        recoverable: true,
        timestamp: Date.now(),
      });
    }

    // Try to get preview URL
    let previewUrl: string | undefined;
    try {
      previewUrl = await getPreviewUrl(projectId, 3000) || undefined;
      if (previewUrl) {
        updateProject(projectId, { previewUrl });
        onEvent({
          type: 'preview',
          url: previewUrl,
          timestamp: Date.now(),
        });
      }
    } catch {
      // Preview might not be available yet
    }

    updateProject(projectId, { status: 'complete' });

    onEvent({
      type: 'complete',
      message: result.text || 'Task completed.',
      timestamp: Date.now(),
    });

    return {
      success: true,
      text: result.text || '',
      toolCalls: toolCallCount,
      iterations: result.steps?.length || result.toolCalls?.length || 0,
      durationMs,
      previewUrl,
    };

  } catch (error) {
    const durationMs = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    updateProject(projectId, { status: 'error' });

    onEvent({
      type: 'error',
      message: errorMessage,
      recoverable: false,
      timestamp: Date.now(),
    });

    onEvent({
      type: 'complete',
      message: `Failed after ${durationMs}ms: ${errorMessage}`,
      timestamp: Date.now(),
    });

    return {
      success: false,
      text: errorMessage,
      toolCalls: toolCallCount,
      iterations: 0,
      durationMs,
    };
  }
}
