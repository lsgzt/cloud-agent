# Deployment Guide

## Prerequisites

1. **Vercel Account** with Sandbox access (currently in limited availability)
2. **OpenRouter Account** with API key
3. **Node.js 20+** installed locally

## Step 1: Get OpenRouter API Key

1. Go to [https://openrouter.ai/keys](https://openrouter.ai/keys)
2. Create a new API key
3. Copy the key (starts with `sk-or-v1-`)

## Step 2: Get Vercel Sandbox Access

1. Vercel Sandbox is currently in limited availability
2. You need to be approved for the beta
3. Once approved, install the Vercel CLI and login:
   ```bash
   npm i -g vercel
   vercel login
   ```
4. The `@vercel/sandbox` package will use your CLI auth token automatically

## Step 3: Local Development

```bash
# Clone/navigate to the project
cd cloud-ai-coder

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local and add your OPENROUTER_API_KEY

# Run the development server
npm run dev
```

The app will run in **mock sandbox mode** if no Vercel auth is detected. This lets you test the UI and agent flow without actual sandbox access.

## Step 4: Deploy to Vercel

```bash
# Link to your Vercel project
vercel

# Set environment variables in Vercel dashboard
# Or use CLI:
vercel env add OPENROUTER_API_KEY
vercel env add OPENROUTER_MODEL

# Deploy to production
vercel --prod
```

## Required Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `OPENROUTER_API_KEY` | Yes | - | Your OpenRouter API key |
| `OPENROUTER_MODEL` | No | `z-ai/glm-5.2:free` | Model to use |
| `OPENROUTER_HTTP_REFERER` | No | - | Your app URL (for OpenRouter rankings) |
| `OPENROUTER_APP_TITLE` | No | `Cloud AI Coder` | App title for OpenRouter |
| `MAX_AGENT_ITERATIONS` | No | `30` | Max agent loop iterations |
| `MAX_TOOL_CALLS` | No | `100` | Max tool calls per run |
| `MAX_EXECUTION_TIME_MS` | No | `600000` | Max execution time (10 min) |
| `SANDBOX_TIMEOUT_MS` | No | `300000` | Sandbox timeout (5 min) |

## Mock Mode

If Vercel Sandbox credentials are not available, the app automatically falls back to **mock mode**:
- Simulates sandbox responses
- Allows UI testing and development
- Shows mock preview URLs
- Does not execute real code

To force mock mode, set:
```
NODE_ENV=development
```
And ensure no Vercel CLI auth is present.

## Architecture Overview

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Browser   │────▶│  Next.js API │────▶│  Agent (AI SDK) │
└─────────────┘     └──────────────┘     └─────────────────┘
       ▲                                            │
       │                                            ▼
       │                                    ┌─────────────────┐
       │                                    │  OpenRouter LLM │
       │                                    └─────────────────┘
       │                                            │
       │                                            ▼
       │                                    ┌─────────────────┐
       │                                    │  Sandbox Tools  │
       │                                    └─────────────────┘
       │                                            │
       │                                            ▼
       │                                    ┌─────────────────┐
       └────────────────────────────────────│  Vercel Sandbox │
            SSE Stream                      │  (or Mock)      │
                                            └─────────────────┘
```

## Troubleshooting

### "No active sandbox for project"
- The sandbox may have timed out
- The agent will create a new one automatically

### OpenRouter API errors
- Check your API key is valid
- Check the model name is correct
- Free models may have rate limits

### Build errors
- Ensure Node.js 20+ is installed
- Delete `node_modules` and `package-lock.json` and reinstall

### Preview not loading
- The dev server may still be starting
- Try refreshing after 10-15 seconds
- Check the sandbox logs for errors
