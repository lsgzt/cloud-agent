# Cloud AI Coder

A production-quality cloud-based AI coding agent platform built with Next.js, Vercel Sandbox, and OpenRouter.

## Architecture

```
Browser
   │
   │ User prompt
   ▼
Next.js application
   │
   ▼
Agent orchestration API
   │
   ├── Creates/initializes Vercel Sandbox
   ├── Starts coding-agent loop
   └── Streams agent events to browser
   │
   ▼
Vercel Sandbox
   │
   ├── Project filesystem
   ├── Shell
   ├── npm/pnpm/bun
   ├── git
   └── development server
   │
   ▼
OpenRouter
   │
   ▼
Free coding model
```

## Features

- **Autonomous Coding Agent**: The AI inspects, plans, implements, verifies, and deploys applications
- **Real-time Streaming**: Live event stream from agent to browser via SSE
- **Live Preview**: Embedded preview of the running application
- **Project Management**: Create, manage, and iterate on multiple projects
- **Sandbox Isolation**: All code execution happens inside Vercel Sandboxes
- **Tool-based Agent**: The model decides when to use file operations, commands, builds, tests
- **Error Recovery**: The agent inspects errors and attempts fixes automatically
- **Dark/Light Theme**: Modern UI with theme support

## Prerequisites

- Node.js 20+
- Vercel account with Sandbox access
- OpenRouter API key

## Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```bash
# Required
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Optional - defaults shown
OPENROUTER_MODEL=z-ai/glm-5.2:free
OPENROUTER_HTTP_REFERER=https://your-app.vercel.app
OPENROUTER_APP_TITLE=Cloud AI Coder

# Agent limits
MAX_AGENT_ITERATIONS=30
MAX_TOOL_CALLS=100
MAX_EXECUTION_TIME_MS=600000

# Sandbox
SANDBOX_TIMEOUT_MS=300000
```

## Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build
```

## Deployment

Deploy to Vercel:

```bash
vercel --prod
```

Make sure to set all environment variables in the Vercel dashboard.

## Agent Tools

The coding agent has access to these tools:

- `list_files` - Explore the project directory
- `read_file` - Read file contents
- `write_file` - Create or overwrite files
- `edit_file` - Make targeted edits to existing files
- `delete_file` - Remove files or directories
- `create_directory` - Create directories
- `execute_command` - Run shell commands
- `run_tests` - Execute test suites
- `run_build` - Build the project
- `start_dev_server` - Start the dev server (detached)
- `inspect_environment` - Check Node/npm versions
- `git_status` / `git_diff` - Git operations

## Project Lifecycle

1. User describes an application
2. Backend creates a Vercel Sandbox
3. Agent starts the coding loop
4. Agent creates/modifies files inside the sandbox
5. Agent installs dependencies
6. Agent runs build/tests and fixes errors
7. Agent starts the dev server
8. Live preview appears in the UI
9. User can send follow-up instructions

## Security

- OpenRouter API key is server-side only
- All generated code runs inside isolated Vercel Sandboxes
- No secrets are exposed to the browser or generated projects
- Environment variables are not inherited into the sandbox

## License

MIT
