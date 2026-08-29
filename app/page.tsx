'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Project, AgentEvent } from '@/types';
import { ProjectSidebar } from '@/components/project-sidebar';
import { ChatPanel } from '@/components/chat-panel';
import { PreviewPanel } from '@/components/preview-panel';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  Code2,
  Sparkles,
  Loader2,
  PanelLeft,
  PanelRight,
} from 'lucide-react';

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [welcomePrompt, setWelcomePrompt] = useState('');
  const [hasStarted, setHasStarted] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId);

  // Load projects on mount
  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.projects) {
        setProjects(data.projects);
      }
    } catch (err) {
      console.error('Failed to fetch projects:', err);
    }
  };

  const createProject = async (userPrompt: string): Promise<Project> => {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userPrompt }),
    });
    const data = await res.json();
    if (!data.project) throw new Error('Failed to create project');
    setProjects((prev) => [data.project, ...prev]);
    return data.project;
  };

  const handleNewProject = () => {
    setActiveProjectId(null);
    setEvents([]);
    setHasStarted(false);
    setWelcomePrompt('');
  };

  const handleSelectProject = (project: Project) => {
    setActiveProjectId(project.id);
    setEvents(project.messages);
    setHasStarted(true);
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (activeProjectId === id) {
        setActiveProjectId(null);
        setEvents([]);
        setHasStarted(false);
      }
    } catch (err) {
      console.error('Failed to delete project:', err);
    }
  };

  const runAgentStream = useCallback(async (prompt: string, projectId: string) => {
    if (isRunning) return;

    setIsRunning(true);
    const abortController = new AbortController();
    abortRef.current = abortController;

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, projectId }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;

            try {
              const event: AgentEvent = JSON.parse(data);
              setEvents((prev) => [...prev, event]);

              if (event.type === 'preview' && event.url) {
                setProjects((prev) =>
                  prev.map((p) =>
                    p.id === projectId
                      ? { ...p, previewUrl: event.url }
                      : p
                  )
                );
              }
            } catch {
              // Ignore malformed events
            }
          }
        }
      }

      // Refresh projects list
      await fetchProjects();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setEvents((prev) => [
          ...prev,
          {
            type: 'status',
            message: 'Agent stopped by user',
            timestamp: Date.now(),
          },
        ]);
      } else {
        setEvents((prev) => [
          ...prev,
          {
            type: 'error',
            message: err instanceof Error ? err.message : 'Unknown error',
            recoverable: false,
            timestamp: Date.now(),
          },
        ]);
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  }, [isRunning]);

  const handleWelcomeSubmit = async () => {
    if (!welcomePrompt.trim()) return;

    try {
      const project = await createProject(welcomePrompt.trim());
      setActiveProjectId(project.id);
      setHasStarted(true);
      await runAgentStream(welcomePrompt.trim(), project.id);
    } catch (err) {
      console.error('Failed to start:', err);
    }
  };

  const handleChatSend = async (prompt: string) => {
    if (!activeProjectId) {
      // Create new project from chat
      try {
        const project = await createProject(prompt);
        setActiveProjectId(project.id);
        await runAgentStream(prompt, project.id);
      } catch (err) {
        console.error('Failed to start:', err);
      }
      return;
    }
    await runAgentStream(prompt, activeProjectId);
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  // Welcome screen
  if (!hasStarted) {
    return (
      <div className="flex h-screen bg-background">
        {showSidebar && (
          <ProjectSidebar
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={handleSelectProject}
            onNewProject={handleNewProject}
            onDeleteProject={handleDeleteProject}
            className="w-64 shrink-0"
          />
        )}
        <div className="flex-1 flex flex-col items-center justify-center p-8">
          <div className="max-w-2xl w-full text-center">
            <div className="mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-4">
                <Code2 className="h-8 w-8 text-primary" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight mb-2">
                Cloud AI Coder
              </h1>
              <p className="text-muted-foreground text-lg">
                Describe an application and watch it come to life
              </p>
            </div>

            <div className="bg-card border border-border rounded-xl p-1 shadow-lg">
              <Textarea
                value={welcomePrompt}
                onChange={(e) => setWelcomePrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleWelcomeSubmit();
                  }
                }}
                placeholder="Build me a modern expense tracker with authentication and charts..."
                className="min-h-[120px] resize-none border-0 shadow-none focus-visible:ring-0 text-base"
              />
              <div className="flex items-center justify-between px-3 pb-2">
                <p className="text-xs text-muted-foreground">
                  Press Enter to send, Shift+Enter for new line
                </p>
                <Button
                  onClick={handleWelcomeSubmit}
                  disabled={!welcomePrompt.trim() || isRunning}
                  className="gap-2"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Building...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Build
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                'Build me a simple todo app with React',
                'Create a weather dashboard with charts',
                'Make a markdown notes app with dark mode',
              ].map((example) => (
                <button
                  key={example}
                  onClick={() => {
                    setWelcomePrompt(example);
                  }}
                  className="text-left p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors text-sm text-muted-foreground"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main workspace
  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      {showSidebar && (
        <ProjectSidebar
          projects={projects}
          activeProjectId={activeProjectId}
          onSelectProject={handleSelectProject}
          onNewProject={handleNewProject}
          onDeleteProject={handleDeleteProject}
          className="w-64 shrink-0"
        />
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setShowSidebar(!showSidebar)}
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
            <div className="h-4 w-px bg-border" />
            <Code2 className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium truncate max-w-[200px]">
              {activeProject?.name || 'New Project'}
            </span>
            {activeProject?.status === 'running' && (
              <Loader2 className="h-3 w-3 animate-spin text-primary" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowPreview(!showPreview)}
              className="gap-1.5"
            >
              <PanelRight className="h-4 w-4" />
              {showPreview ? 'Hide Preview' : 'Show Preview'}
            </Button>
          </div>
        </div>

        {/* Workspace */}
        <div className="flex-1 flex min-h-0">
          {/* Chat / Agent Panel */}
          <ChatPanel
            events={events}
            isRunning={isRunning}
            onSend={handleChatSend}
            onStop={handleStop}
            className={cn('min-w-0', showPreview ? 'w-1/2' : 'w-full')}
          />

          {/* Preview Panel */}
          {showPreview && (
            <div className="w-1/2 border-l border-border min-w-0">
              <PreviewPanel
                url={activeProject?.previewUrl || null}
                isLoading={isRunning && !activeProject?.previewUrl}
                className="h-full"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
