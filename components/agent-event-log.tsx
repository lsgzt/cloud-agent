'use client';

import { useRef, useEffect } from 'react';
import { AgentEvent } from '@/types';
import { cn } from '@/lib/utils';
import {
  CheckCircle,
  XCircle,
  Loader2,
  FileText,
  Terminal,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  FolderOpen,
  Trash2,
  Edit3,
  Plus,
  GitBranch,
  Settings,
} from 'lucide-react';

interface AgentEventLogProps {
  events: AgentEvent[];
  className?: string;
}

function EventIcon({ type }: { type: AgentEvent['type'] }) {
  switch (type) {
    case 'status':
      return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
    case 'tool_start':
      return <Settings className="h-4 w-4 text-muted-foreground" />;
    case 'tool_end':
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case 'file_changed':
      return <FileText className="h-4 w-4 text-blue-400" />;
    case 'command':
      return <Terminal className="h-4 w-4 text-yellow-400" />;
    case 'error':
      return <XCircle className="h-4 w-4 text-red-500" />;
    case 'preview':
      return <ExternalLink className="h-4 w-4 text-green-400" />;
    case 'complete':
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case 'thinking':
      return <Sparkles className="h-4 w-4 text-purple-400" />;
    default:
      return <Sparkles className="h-4 w-4" />;
  }
}

function FileOperationIcon({ operation }: { operation: string }) {
  switch (operation) {
    case 'write':
      return <FileText className="h-3 w-3" />;
    case 'edit':
      return <Edit3 className="h-3 w-3" />;
    case 'delete':
      return <Trash2 className="h-3 w-3" />;
    case 'create_dir':
      return <FolderOpen className="h-3 w-3" />;
    default:
      return <Plus className="h-3 w-3" />;
  }
}

function EventItem({ event }: { event: AgentEvent }) {
  const time = new Date(event.timestamp).toLocaleTimeString();

  switch (event.type) {
    case 'status':
      return (
        <div className="flex items-start gap-2 py-1.5 animate-slide-in">
          <EventIcon type="status" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-foreground">{event.message}</p>
            <p className="text-xs text-muted-foreground">{time}</p>
          </div>
        </div>
      );

    case 'thinking':
      return (
        <div className="flex items-start gap-2 py-1 animate-slide-in opacity-70">
          <EventIcon type="thinking" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground italic">{event.message}</p>
          </div>
        </div>
      );

    case 'tool_start':
      return (
        <div className="flex items-start gap-2 py-1 animate-slide-in">
          <EventIcon type="tool_start" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground">
              Running <code className="text-xs bg-muted px-1 rounded">{event.tool}</code>
            </p>
          </div>
        </div>
      );

    case 'tool_end':
      return (
        <div className="flex items-start gap-2 py-0.5 animate-slide-in ml-6">
          <CheckCircle className="h-3 w-3 text-green-500 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            {event.tool} completed
          </p>
        </div>
      );

    case 'file_changed':
      return (
        <div className="flex items-start gap-2 py-1 animate-slide-in ml-6">
          <FileOperationIcon operation={event.operation} />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground">
              <span className="capitalize">{event.operation}</span>{' '}
              <code className="text-blue-400">{event.path}</code>
            </p>
          </div>
        </div>
      );

    case 'command':
      return (
        <div className="flex items-start gap-2 py-1 animate-slide-in ml-6">
          <Terminal className="h-3 w-3 text-yellow-400 mt-0.5" />
          <div className="flex-1 min-w-0">
            <code className="text-xs text-muted-foreground block truncate">$ {event.command}</code>
            {event.exitCode !== 0 && (
              <p className="text-xs text-red-400 mt-0.5">Exit code: {event.exitCode}</p>
            )}
            {event.stdout && (
              <pre className="mt-1 text-xs max-h-32 overflow-auto">{event.stdout}</pre>
            )}
            {event.stderr && (
              <pre className="mt-1 text-xs max-h-32 overflow-auto text-red-400">{event.stderr}</pre>
            )}
          </div>
        </div>
      );

    case 'error':
      return (
        <div className="flex items-start gap-2 py-1.5 animate-slide-in">
          <EventIcon type="error" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-red-400">{event.message}</p>
            {event.recoverable && (
              <p className="text-xs text-yellow-400">Attempting to recover...</p>
            )}
          </div>
        </div>
      );

    case 'preview':
      return (
        <div className="flex items-start gap-2 py-2 animate-slide-in">
          <EventIcon type="preview" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-green-400 font-medium">Preview ready</p>
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-400 hover:underline break-all"
            >
              {event.url}
            </a>
          </div>
        </div>
      );

    case 'complete':
      return (
        <div className="flex items-start gap-2 py-2 animate-slide-in border-t border-border mt-2">
          <EventIcon type="complete" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-green-400">{event.message}</p>
          </div>
        </div>
      );

    default:
      return null;
  }
}

export function AgentEventLog({ events, className }: AgentEventLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  return (
    <div
      ref={scrollRef}
      className={cn(
        'flex-1 overflow-y-auto p-4 space-y-1',
        className
      )}
    >
      {events.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
          <Sparkles className="h-8 w-8 mb-2 opacity-50" />
          <p className="text-sm">Agent events will appear here</p>
        </div>
      ) : (
        events.map((event, i) => (
          <EventItem key={`${event.timestamp}-${i}`} event={event} />
        ))
      )}
    </div>
  );
}
