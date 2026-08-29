import { Project, AgentEvent } from '@/types';
import { generateId, sanitizeFilename } from '@/lib/utils';

// In-memory project store. Replace with a database for production.
const projects = new Map<string, Project>();

export function createProject(userPrompt: string): Project {
  const id = generateId();
  const name = sanitizeFilename(userPrompt.slice(0, 50));
  const project: Project = {
    id,
    name,
    userPrompt,
    sandboxId: null,
    sandboxName: null,
    previewUrl: null,
    status: 'idle',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: [],
  };
  projects.set(id, project);
  return project;
}

export function getProject(id: string): Project | undefined {
  return projects.get(id);
}

export function updateProject(id: string, updates: Partial<Project>): Project | undefined {
  const project = projects.get(id);
  if (!project) return undefined;
  const updated = { ...project, ...updates, updatedAt: Date.now() };
  projects.set(id, updated);
  return updated;
}

export function addProjectEvent(id: string, event: AgentEvent): void {
  const project = projects.get(id);
  if (!project) return;
  project.messages.push(event);
  project.updatedAt = Date.now();
}

export function listProjects(): Project[] {
  return Array.from(projects.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export function deleteProject(id: string): boolean {
  return projects.delete(id);
}
