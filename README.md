# SpecForge

AI-driven architecture planner that converts user product ideas into structured specs, DB schemas, and test cases.

[Live Demo Placeholder](https://example.com)

## Features
- AI Plan Generation: Generates structured feature lists, tech stacks, API routes, and test suites.
- Supabase Integration: Persists generated plans to PostgreSQL with Row Level Security.
- Authentication: Built-in Supabase Auth (Magic Link/Email OTP).
- Robust Validation: Zod schema validation with automatic model retry on parse failure.

## Architecture
```
User Idea → Zod Validation → LLM / Mock Generator → JSON Extraction & Retry → Supabase (PostgreSQL)
```

## Setup Steps
1. Clone repository & install dependencies:
   ```bash
   git clone <repo-url> && cd llm-stack && npm install
   ```
   
2. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```

3. Run tests & eval:
   ```bash
   npm test
   npm run eval
   ```

4. Start development server:
   ```bash
   npm run dev
   ```

## Environment Variables
| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project REST URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anonymous API key |
| `GOOGLE_API_KEY` | Google Generative AI API Key |

## What I'd Build Next
- Streaming LLM plan generation using Server-Sent Events.
- Interactive plan editing & component export for Cursor/v0.

## Built with AI-assisted tools
- **Human authored**: Core system design, Zod schemas, evaluation harness structure, test cases, and architectural decisions.
- **AI assisted**: Boilerplate generation, prompt refinement, and unit test implementations.
