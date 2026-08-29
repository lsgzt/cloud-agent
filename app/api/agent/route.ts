import { NextRequest, NextResponse } from 'next/server';
import { runAgent } from '@/lib/agent/agent';
import { createProject, getProject, addProjectEvent } from '@/lib/project/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompt, projectId: existingProjectId } = body;

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    // Create or get project
    let projectId: string;
    if (existingProjectId) {
      const existing = getProject(existingProjectId);
      if (!existing) {
        return NextResponse.json(
          { error: 'Project not found' },
          { status: 404 }
        );
      }
      projectId = existingProjectId;
    } else {
      const project = createProject(prompt);
      projectId = project.id;
    }

    // Create a TransformStream for SSE
    const encoder = new TextEncoder();
    const stream = new TransformStream();
    const writer = stream.writable.getWriter();

    // Start agent in background
    const agentPromise = runAgent({
      projectId,
      userPrompt: prompt,
      onEvent: async (event) => {
        try {
          await writer.write(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // Writer might be closed
        }
      },
    });

    // Close writer when agent finishes
    agentPromise.then(async () => {
      try {
        await writer.write(encoder.encode('data: [DONE]\n\n'));
        await writer.close();
      } catch {
        // Already closed
      }
    }).catch(async (err) => {
      try {
        await writer.write(
          encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: err.message,
            timestamp: Date.now(),
          })}\n\n`)
        );
        await writer.write(encoder.encode('data: [DONE]\n\n'));
        await writer.close();
      } catch {
        // Already closed
      }
    });

    return new Response(stream.readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
