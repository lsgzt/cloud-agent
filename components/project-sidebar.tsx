'use client';

import { Project } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Folder, Trash2, Plus, Clock } from 'lucide-react';

interface ProjectSidebarProps {
  projects: Project[];
  activeProjectId: string | null;
  onSelectProject: (project: Project) => void;
  onNewProject: () => void;
  onDeleteProject: (id: string) => void;
  className?: string;
}

export function ProjectSidebar({
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  className,
}: ProjectSidebarProps) {
  return (
    <div className={cn('flex flex-col h-full border-r border-border bg-muted/20', className)}>
      <div className="p-3 border-b border-border">
        <Button onClick={onNewProject} className="w-full" size="sm">
          <Plus className="h-4 w-4 mr-1.5" />
          New Project
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {projects.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Folder className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-xs">No projects yet</p>
          </div>
        ) : (
          projects.map((project) => (
            <div
              key={project.id}
              className={cn(
                'group flex items-center gap-2 px-2.5 py-2 rounded-md cursor-pointer transition-colors',
                activeProjectId === project.id
                  ? 'bg-primary/10 text-primary'
                  : 'hover:bg-muted text-foreground'
              )}
              onClick={() => onSelectProject(project)}
            >
              <Folder className="h-4 w-4 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{project.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {project.userPrompt.slice(0, 40)}...
                </p>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteProject(project.id);
                  }}
                >
                  <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
