import { tool } from 'ai';
import { z } from 'zod';
import {
  executeCommand,
  writeFile,
  readFile,
  listFiles,
  fileExists,
  createDirectory,
  deleteFile,
  getPreviewUrl,
} from '@/lib/sandbox/manager';
import { addProjectEvent } from '@/lib/project/store';

export function createSandboxTools(projectId: string) {
  return {
    list_files: tool({
      description: 'List files in a directory within the sandbox',
      inputSchema: z.object({
        path: z.string().describe('Directory path relative to /vercel/sandbox'),
      }),
      execute: async ({ path }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'list_files',
          input: { path },
          timestamp: Date.now(),
        });
        const files = await listFiles(projectId, path);
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'list_files',
          output: { files },
          timestamp: Date.now(),
        });
        return { files };
      },
    }),

    read_file: tool({
      description: 'Read the contents of a file in the sandbox',
      inputSchema: z.object({
        path: z.string().describe('File path relative to /vercel/sandbox'),
      }),
      execute: async ({ path }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'read_file',
          input: { path },
          timestamp: Date.now(),
        });
        const content = await readFile(projectId, path);
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'read_file',
          output: { path, length: content.length },
          timestamp: Date.now(),
        });
        return { content, path };
      },
    }),

    write_file: tool({
      description: 'Create or overwrite a file in the sandbox',
      inputSchema: z.object({
        path: z.string().describe('File path relative to /vercel/sandbox'),
        content: z.string().describe('File content'),
      }),
      execute: async ({ path, content }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'write_file',
          input: { path, length: content.length },
          timestamp: Date.now(),
        });
        await writeFile(projectId, path, content);
        addProjectEvent(projectId, {
          type: 'file_changed',
          path,
          operation: 'write',
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'write_file',
          output: { path },
          timestamp: Date.now(),
        });
        return { success: true, path };
      },
    }),

    edit_file: tool({
      description: 'Edit a specific part of a file by replacing old text with new text',
      inputSchema: z.object({
        path: z.string().describe('File path relative to /vercel/sandbox'),
        oldText: z.string().describe('The exact text to replace'),
        newText: z.string().describe('The replacement text'),
      }),
      execute: async ({ path, oldText, newText }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'edit_file',
          input: { path },
          timestamp: Date.now(),
        });
        const current = await readFile(projectId, path);
        if (!current.includes(oldText)) {
          addProjectEvent(projectId, {
            type: 'error',
            message: `Could not find text to replace in ${path}`,
            recoverable: true,
            timestamp: Date.now(),
          });
          return { success: false, error: 'Old text not found in file' };
        }
        const updated = current.replace(oldText, newText);
        await writeFile(projectId, path, updated);
        addProjectEvent(projectId, {
          type: 'file_changed',
          path,
          operation: 'edit',
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'edit_file',
          output: { path },
          timestamp: Date.now(),
        });
        return { success: true, path };
      },
    }),

    delete_file: tool({
      description: 'Delete a file or directory in the sandbox',
      inputSchema: z.object({
        path: z.string().describe('Path to delete relative to /vercel/sandbox'),
      }),
      execute: async ({ path }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'delete_file',
          input: { path },
          timestamp: Date.now(),
        });
        await deleteFile(projectId, path);
        addProjectEvent(projectId, {
          type: 'file_changed',
          path,
          operation: 'delete',
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'delete_file',
          output: { path },
          timestamp: Date.now(),
        });
        return { success: true, path };
      },
    }),

    create_directory: tool({
      description: 'Create a directory in the sandbox',
      inputSchema: z.object({
        path: z.string().describe('Directory path relative to /vercel/sandbox'),
      }),
      execute: async ({ path }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'create_directory',
          input: { path },
          timestamp: Date.now(),
        });
        await createDirectory(projectId, path);
        addProjectEvent(projectId, {
          type: 'file_changed',
          path,
          operation: 'create_dir',
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'create_directory',
          output: { path },
          timestamp: Date.now(),
        });
        return { success: true, path };
      },
    }),

    execute_command: tool({
      description: 'Execute a shell command in the sandbox',
      inputSchema: z.object({
        command: z.string().describe('The command to run'),
        args: z.array(z.string()).optional().describe('Command arguments'),
        cwd: z.string().optional().describe('Working directory relative to /vercel/sandbox'),
      }),
      execute: async ({ command, args = [], cwd }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'execute_command',
          input: { command, args, cwd },
          timestamp: Date.now(),
        });
        const result = await executeCommand(projectId, command, args, { cwd });
        addProjectEvent(projectId, {
          type: 'command',
          command: `${command} ${args.join(' ')}`,
          stdout: result.stdout.slice(0, 5000),
          stderr: result.stderr.slice(0, 5000),
          exitCode: result.exitCode,
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'execute_command',
          output: { exitCode: result.exitCode },
          timestamp: Date.now(),
        });
        return {
          exitCode: result.exitCode,
          stdout: result.stdout.slice(0, 10000),
          stderr: result.stderr.slice(0, 10000),
        };
      },
    }),

    run_tests: tool({
      description: 'Run the test suite in the sandbox',
      inputSchema: z.object({
        cwd: z.string().optional().describe('Working directory relative to /vercel/sandbox'),
        command: z.string().optional().describe('Custom test command (default: npm test)'),
      }),
      execute: async ({ cwd, command }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'run_tests',
          input: { cwd, command },
          timestamp: Date.now(),
        });
        const testCommand = command || 'npm';
        const testArgs = command ? [] : ['test'];
        const result = await executeCommand(projectId, testCommand, testArgs, { cwd });
        addProjectEvent(projectId, {
          type: 'command',
          command: `${testCommand} ${testArgs.join(' ')}`,
          stdout: result.stdout.slice(0, 5000),
          stderr: result.stderr.slice(0, 5000),
          exitCode: result.exitCode,
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'run_tests',
          output: { exitCode: result.exitCode },
          timestamp: Date.now(),
        });
        return {
          exitCode: result.exitCode,
          stdout: result.stdout.slice(0, 10000),
          stderr: result.stderr.slice(0, 10000),
        };
      },
    }),

    run_build: tool({
      description: 'Run the build command in the sandbox',
      inputSchema: z.object({
        cwd: z.string().optional().describe('Working directory relative to /vercel/sandbox'),
        command: z.string().optional().describe('Custom build command (default: npm run build)'),
      }),
      execute: async ({ cwd, command }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'run_build',
          input: { cwd, command },
          timestamp: Date.now(),
        });
        const buildCommand = command || 'npm';
        const buildArgs = command ? [] : ['run', 'build'];
        const result = await executeCommand(projectId, buildCommand, buildArgs, { cwd });
        addProjectEvent(projectId, {
          type: 'command',
          command: `${buildCommand} ${buildArgs.join(' ')}`,
          stdout: result.stdout.slice(0, 5000),
          stderr: result.stderr.slice(0, 5000),
          exitCode: result.exitCode,
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'run_build',
          output: { exitCode: result.exitCode },
          timestamp: Date.now(),
        });
        return {
          exitCode: result.exitCode,
          stdout: result.stdout.slice(0, 10000),
          stderr: result.stderr.slice(0, 10000),
        };
      },
    }),

    start_dev_server: tool({
      description: 'Start the development server in the background',
      inputSchema: z.object({
        cwd: z.string().optional().describe('Working directory relative to /vercel/sandbox'),
        command: z.string().optional().describe('Custom dev command (default: npm run dev)'),
        port: z.number().optional().describe('Port to expose (default: 3000)'),
      }),
      execute: async ({ cwd, command, port = 3000 }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'start_dev_server',
          input: { cwd, command, port },
          timestamp: Date.now(),
        });
        const devCommand = command || 'npm';
        const devArgs = command ? [] : ['run', 'dev'];
        await executeCommand(projectId, devCommand, devArgs, { cwd, detached: true });

        // Give the server a moment to start
        await new Promise(r => setTimeout(r, 3000));

        const previewUrl = await getPreviewUrl(projectId, port);
        addProjectEvent(projectId, {
          type: 'preview',
          url: previewUrl || '',
          timestamp: Date.now(),
        });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'start_dev_server',
          output: { previewUrl },
          timestamp: Date.now(),
        });
        return { previewUrl, port };
      },
    }),

    inspect_environment: tool({
      description: 'Inspect the sandbox environment (Node version, npm version, etc.)',
      inputSchema: z.object({}),
      execute: async () => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'inspect_environment',
          timestamp: Date.now(),
        });
        const nodeVersion = await executeCommand(projectId, 'node', ['--version']);
        const npmVersion = await executeCommand(projectId, 'npm', ['--version']);
        const pwd = await executeCommand(projectId, 'pwd');
        const ls = await executeCommand(projectId, 'ls', ['-la']);
        const output = {
          node: nodeVersion.stdout.trim(),
          npm: npmVersion.stdout.trim(),
          pwd: pwd.stdout.trim(),
          files: ls.stdout.trim().split('\n'),
        };
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'inspect_environment',
          output,
          timestamp: Date.now(),
        });
        return output;
      },
    }),

    git_status: tool({
      description: 'Check git status in the sandbox',
      inputSchema: z.object({
        cwd: z.string().optional().describe('Working directory'),
      }),
      execute: async ({ cwd }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'git_status',
          input: { cwd },
          timestamp: Date.now(),
        });
        const result = await executeCommand(projectId, 'git', ['status'], { cwd });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'git_status',
          output: { exitCode: result.exitCode },
          timestamp: Date.now(),
        });
        return {
          exitCode: result.exitCode,
          stdout: result.stdout,
          stderr: result.stderr,
        };
      },
    }),

    git_diff: tool({
      description: 'Show git diff in the sandbox',
      inputSchema: z.object({
        cwd: z.string().optional().describe('Working directory'),
      }),
      execute: async ({ cwd }) => {
        addProjectEvent(projectId, {
          type: 'tool_start',
          tool: 'git_diff',
          input: { cwd },
          timestamp: Date.now(),
        });
        const result = await executeCommand(projectId, 'git', ['diff'], { cwd });
        addProjectEvent(projectId, {
          type: 'tool_end',
          tool: 'git_diff',
          output: { exitCode: result.exitCode },
          timestamp: Date.now(),
        });
        return {
          exitCode: result.exitCode,
          stdout: result.stdout,
          stderr: result.stderr,
        };
      },
    }),
  };
}
