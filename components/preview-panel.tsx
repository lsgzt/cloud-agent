'use client';

import { useState } from 'react';
import { ExternalLink, RefreshCw, Maximize2, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PreviewPanelProps {
  url: string | null;
  isLoading: boolean;
  className?: string;
}

export function PreviewPanel({ url, isLoading, className }: PreviewPanelProps) {
  const [refreshKey, setRefreshKey] = useState(0);

  if (!url && !isLoading) {
    return (
      <div className={cn('flex flex-col items-center justify-center h-full bg-muted/30', className)}>
        <Monitor className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
        <p className="text-muted-foreground text-sm">No preview available yet</p>
        <p className="text-muted-foreground text-xs mt-1">The preview will appear here once the dev server starts</p>
      </div>
    );
  }

  if (isLoading && !url) {
    return (
      <div className={cn('flex flex-col items-center justify-center h-full bg-muted/30', className)}>
        <RefreshCw className="h-8 w-8 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground text-sm">Starting development server...</p>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col h-full', className)}>
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
          </div>
          <span className="text-xs text-muted-foreground ml-2 truncate max-w-[200px]">
            {url}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setRefreshKey(k => k + 1)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => url && window.open(url, '_blank')}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      <div className="flex-1 relative">
        {url ? (
          <iframe
            key={refreshKey}
            src={url}
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            title="Preview"
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <RefreshCw className="h-8 w-8 text-primary animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}
