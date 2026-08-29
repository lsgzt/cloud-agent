'use client';

import { useState, useRef, useEffect } from 'react';
import { AgentEvent } from '@/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AgentEventLog } from './agent-event-log';
import { cn } from '@/lib/utils';
import { Send, Square, Sparkles, Loader2 } from 'lucide-react';

interface ChatPanelProps {
  events: AgentEvent[];
  isRunning: boolean;
  onSend: (prompt: string) => void;
  onStop: () => void;
  className?: string;
}

export function ChatPanel({ events, isRunning, onSend, onStop, className }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = () => {
    if (!input.trim() || isRunning) return;
    onSend(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Event Log */}
      <AgentEventLog events={events} className="flex-1" />

      {/* Input Area */}
      <div className="border-t border-border p-3 bg-background">
        <div className="flex gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isRunning ? 'Agent is working...' : 'What do you want to build?'}
            disabled={isRunning}
            className="min-h-[44px] max-h-[200px] resize-none"
            rows={1}
          />
          {isRunning ? (
            <Button
              variant="destructive"
              size="icon"
              onClick={onStop}
              className="shrink-0 h-[44px] w-[44px]"
            >
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={!input.trim()}
              className="shrink-0 h-[44px] w-[44px]"
              size="icon"
            >
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between mt-1.5">
          <p className="text-[10px] text-muted-foreground">
            {isRunning ? (
              <span className="flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                Agent is working...
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                Press Enter to send, Shift+Enter for new line
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
