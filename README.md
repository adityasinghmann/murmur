<p align="center">
  <strong style="font-size: 2.4rem;">✺ MURMUR</strong>
</p>

<p align="center">
  <strong>Agent Swarm Orchestrator</strong><br />
  Turn one complex goal into a live, coordinated AI agent swarm.
</p>

<p align="center">
  <a href="https://github.com/adityasinghmann/murmur">
    <img src="https://img.shields.io/badge/GitHub-View_repository-8B5CF6?style=for-the-badge" alt="View Murmur on GitHub" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-2563EB?style=for-the-badge" alt="MIT License" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/AI-OpenRouter-7C3AED" alt="OpenRouter" />
  <img src="https://img.shields.io/badge/Redis-required-DC382D?logo=redis" alt="Redis" />
  <img src="https://img.shields.io/badge/Kafka-optional-231F20?logo=apachekafka" alt="Optional Kafka" />
  <img src="https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest" alt="Vitest" />
</p>

<p align="center">
  <strong>Plan · Delegate · Execute · Validate · Synthesize</strong>
</p>

<p align="center">
  Sole developer of this version — <a href="https://github.com/adityasinghmann"><strong>Aditya Singh Maan</strong></a>
</p>

---

Murmur is an interactive workspace for coordinating specialist AI agents. Give it a complex goal and a planner breaks that goal into a small **task dependency graph (DAG)**. Independent tasks run in parallel, each result passes through a quality check, and a synthesizer combines the completed work into one final answer.

While the swarm works, Murmur streams the activity to a live **React Flow** graph: watch agents appear, follow their connections, inspect their output, and see validation feedback as it happens.

**[View the source on GitHub →](https://github.com/adityasinghmann/murmur)**

## What makes Murmur different

| Challenge | How Murmur handles it |
| --- | --- |
| One agent tries to do everything | A **Planner** splits the goal into focused specialist tasks. |
| Work happens one step at a time | Independent tasks execute **concurrently** in DAG waves. |
| Weak output can slip through | A **Validator** scores each result and can request one focused revision. |
| Agents lose track of earlier work | A shared **blackboard** passes completed upstream results to dependent tasks. |
| The process feels like a black box | A live graph streams agent activity, status changes, messages, and output. |
| A task fails halfway through | Dependent tasks are skipped; the final answer is told what could not be completed. |

## Agent roles

| Role | Responsibility |
| --- | --- |
| 🧭 **Planner** | Turns the goal into a structured plan of 2–3 tasks and their dependencies. |
| 🔎 **Researcher** | Gathers relevant context, facts, and supporting details. |
| 📊 **Analyst** | Compares options, reasons through trade-offs, and develops recommendations. |
| ✍️ **Writer** | Produces clear, structured, polished content. |
| ⚙️ **Coder** | Creates code or precise technical specifications. |
| 🛡️ **Validator** | Reviews each worker's output against its brief, scores it from 0–10, and gives actionable feedback. |
| 🧬 **Synthesizer** | Combines successful task outputs into one cohesive final deliverable. |

The planner chooses the best-fit worker types for the goal. Tasks with no dependencies can run at the same time; a task that needs earlier work waits for its dependencies.

## How a swarm run works

```mermaid
flowchart TD
    A(["Your goal"]) --> B["Planner"]
    B --> C["Structured task DAG"]
    C --> D1["Researcher"]
    C --> D2["Analyst"]
    C --> D3["Writer / Coder"]
    D1 --> E["Validator"]
    D2 --> E
    D3 --> E
    E -->|Needs improvement| F["One feedback-based revision"]
    F --> E
    E -->|Reviewed / not reviewed| G["Shared blackboard"]
    G --> H["Synthesizer"]
    H --> I(["Final answer"])
```

1. **Plan:** The planner creates a schema-validated task graph. If planner models are unavailable, Murmur falls back to a basic research-and-analysis plan.
2. **Execute:** Every task whose dependencies are ready runs concurrently. Workers receive relevant upstream results as context.
3. **Validate:** A structured validator scores each output. A rejected result gets one revision using the validator's feedback.
4. **Handle failures honestly:** If a worker fails, its dependent tasks are skipped. If validation is unavailable, the result is marked **not reviewed** rather than falsely shown as approved.
5. **Synthesize:** The synthesizer combines completed work into a concise Markdown deliverable and is told which parts could not be produced.

## Architecture

### Request and execution path

```mermaid
flowchart TB
    UI["Browser UI<br/>Next.js + React Flow + Zustand"]
    API["POST /api/swarm<br/>Validate goal + check infrastructure"]
    LIMIT["Redis rate limits"]
    PLAN["Planner<br/>Zod structured output"]
    DAG["DAG scheduler"]
    WORKERS["Specialist workers<br/>Researcher · Analyst · Writer · Coder"]
    REVIEW["Validator<br/>Score + feedback"]
    RETRY["One focused revision"]
    SYNTH["Synthesizer"]
    RESULT["Final Markdown answer"]

    UI --> API --> LIMIT --> PLAN --> DAG --> WORKERS --> REVIEW
    REVIEW -->|Rejected and retry available| RETRY --> REVIEW
    REVIEW -->|Reviewed or not reviewed| SYNTH --> RESULT --> UI
```

### Live events and persistence

```mermaid
flowchart LR
    SWARM["Planner · Workers · Validator · Synthesizer"]
    BUS["EventBus<br/>Ordered event delivery"]
    REDIS[("Redis<br/>Run sessions · Event stream · Rate limits")]
    KAFKA[("Kafka<br/>Optional event mirror")]
    SSE["Server-Sent Events"]
    GRAPH["Live React Flow graph"]

    SWARM --> BUS
    BUS --> REDIS
    BUS -. "when KAFKA_BROKERS is configured" .-> KAFKA
    BUS --> SSE --> GRAPH
    REDIS --> HISTORY["GET /api/swarm/:runId<br/>Saved session + events"]
```

**Redis is required.** It stores run state, the ordered event stream, and distributed rate-limit counters. Events are persisted before the optional Kafka publish. When Kafka is configured, Murmur mirrors versioned swarm events to the configured topic using an idempotent producer.

The local Compose stack provisions a single Kafka broker, a six-partition `murmur.swarm.events` topic, and Redis with append-only persistence. Kafka can be disabled by leaving `KAFKA_BROKERS` empty; Murmur can then run with Redis alone.

## Stack

| Layer | Technology |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript |
| Agent orchestration | Vercel AI SDK, OpenRouter |
| Structured output | Zod |
| Live visualization | React Flow, Zustand |
| Streaming | Server-Sent Events (SSE), ReadableStream |
| Durable run state | Redis, ioredis |
| Event streaming | KafkaJS (optional Kafka mirror) |
| Local infrastructure | Docker Compose |
| Tests | Vitest |
| Production container | Multi-stage Docker build, Next.js standalone output |

## Quick start

### Requirements

- Node.js 22+
- pnpm 11+
- Docker and Docker Compose
- An [OpenRouter API key](https://openrouter.ai/keys)

### 1. Clone and install

```bash
git clone https://github.com/adityasinghmann/murmur.git
cd murmur

pnpm install
cp .env.example .env.local
```

### 2. Configure your environment

Add your OpenRouter key to `.env.local`:

```env
OPENROUTER_API_KEY=your_openrouter_api_key

# Redis is required
REDIS_URL=redis://localhost:6379

# Kafka is optional. Leave empty to use Redis only.
KAFKA_BROKERS=localhost:9092
KAFKA_SWARM_EVENTS_TOPIC=murmur.swarm.events
```

Keep API keys and production credentials server-side. Do not commit `.env.local`.

### 3. Start the infrastructure

```bash
pnpm infra:up
```

This starts Redis and the local Kafka broker. To run without Kafka, leave `KAFKA_BROKERS=` empty in `.env.local`; Redis must still be available.

### 4. Start Murmur

```bash
pnpm dev
```

Open **[http://localhost:3000](http://localhost:3000)**, enter a goal, and deploy the swarm.

### 5. Check service health

```bash
curl -i http://localhost:3000/api/health
```

The health endpoint reports Redis and Kafka readiness. Kafka is treated as healthy when it is disabled; Redis must respond successfully.

## Model routing

Murmur uses OpenRouter to call language models. Model selection is role-aware:

- Planner, validator, worker, and synthesizer can each have their own model override.
- When the OpenRouter key has paid access, the configured Claude model is preferred for structured roles; worker calls remain on the free-model pool to control cost.
- If a model fails, Murmur tries the next model in that role's fallback chain.
- A validator outage is surfaced as **not reviewed**; it is never represented as an approval.

Optional model overrides:

| Variable | Purpose |
| --- | --- |
| `MURMUR_CLAUDE_MODEL` | Preferred Claude model for non-worker roles when paid access is available |
| `MURMUR_PLANNER_MODEL` | Override the planner model |
| `MURMUR_VALIDATOR_MODEL` | Override the validator model |
| `MURMUR_WORKER_MODEL` | Override the worker model |
| `MURMUR_SYNTH_MODEL` | Override the synthesizer model |
| `MURMUR_FORCE_PAID=1` | Force paid-model routing |
| `MURMUR_FORCE_FREE=1` | Force free-model routing |

Free model availability can change. If a provider retires a model, update the relevant fallback or set a role-specific override.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Reports Redis and optional Kafka dependency health. Returns 200 when ready, otherwise 503. |
| `POST` | `/api/swarm` | Starts a swarm run and streams events as Server-Sent Events. |
| `GET` | `/api/swarm/:runId` | Retrieves a saved run session and its persisted events from Redis. |

Start a run from the command line:

```bash
curl -N -X POST http://localhost:3000/api/swarm \
  -H "Content-Type: application/json" \
  -d '{"goal":"Design a launch strategy for an AI code review product"}'
```

The `POST /api/swarm` response includes the run ID in the `x-murmur-run-id` response header. The stream carries the live planner, agent, validator, and synthesis events.

## Rate limits and run retention

Redis-backed limits help control infrastructure usage and model spend.

| Setting | Default | Environment variable |
| --- | ---: | --- |
| Runs per window | 20 | `MURMUR_RUNS_PER_WINDOW` |
| Run window | 3,600 seconds | `MURMUR_RUN_WINDOW_SECONDS` |
| Model calls per window | 120 | `MURMUR_MODEL_CALLS_PER_WINDOW` |
| Model-call window | 3,600 seconds | `MURMUR_MODEL_WINDOW_SECONDS` |
| Run session retention | 86,400 seconds | `MURMUR_RUN_SESSION_TTL_SECONDS` |
| Maximum stored events per run | 10,000 | `MURMUR_RUN_EVENT_STREAM_MAX_LENGTH` |

The current API rate limit is keyed from the request's forwarded client IP. Add your own authentication and deployment-level protections before exposing a public production instance.

## Useful commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Next.js development server |
| `pnpm build` | Build the production application |
| `pnpm start` | Start the production Next.js server |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run the Vitest suite |
| `pnpm infra:up` | Start Redis and Kafka |
| `pnpm infra:ps` | Show infrastructure container status |
| `pnpm infra:topic` | Inspect the local Kafka topic |
| `pnpm infra:logs` | Follow Kafka and Redis logs |
| `pnpm infra:down` | Stop infrastructure containers and keep volumes |
| `pnpm infra:reset` | Stop containers and remove local data volumes |

Run the checks before submitting changes:

```bash
pnpm lint
pnpm test
pnpm build
```

The tests cover DAG scheduling, concurrent task execution, dependency failures, validator retries, unreviewed validator outcomes, model-stream fallback, and Kafka behaviour.

## Build a production image

The repository includes a multi-stage Dockerfile. It builds the Next.js standalone output and runs the app as a non-root user.

```bash
docker build -t murmur:local .
```

Provide `OPENROUTER_API_KEY`, `REDIS_URL`, and any enabled Kafka settings at runtime. Do not bake secrets into the image.

For deployment, use managed Redis with TLS (`rediss://`) and, if Kafka is enabled, a managed Kafka cluster with TLS/SASL and appropriate replication. The included Compose stack is for local development; it is a single-broker setup, not a highly available production cluster. The swarm endpoint is configured for a maximum duration of 300 seconds, so choose a hosting platform that supports the required streaming duration.

## Repository layout

```text
src/
├── app/
│   └── api/
│       ├── health/             # Redis + optional Kafka readiness endpoint
│       └── swarm/              # Start a run (SSE) and retrieve saved run data
├── components/
│   ├── AgentFlowNode.tsx       # Agent node UI
│   ├── GoalBar.tsx             # Goal input and example prompts
│   ├── SwarmGraph.tsx          # Interactive React Flow graph
│   └── SidePanel.tsx           # Agent output, validation and final answer
└── lib/
    ├── swarm/
    │   ├── planner.ts           # Structured task-DAG generation
    │   ├── orchestrator.ts      # Parallel scheduling and synthesis
    │   ├── worker.ts            # Specialist worker prompts and streaming
    │   ├── validator.ts         # Structured quality gate
    │   ├── bus.ts               # Ordered swarm event delivery
    │   ├── session.ts           # Redis sessions and event history
    │   ├── rateLimit.ts         # Redis-backed usage limits
    │   ├── kafka.ts             # Optional Kafka event publishing
    │   ├── redis.ts             # Shared Redis connection
    │   └── models.ts            # Role-based model routing
    ├── store.ts                 # Zustand graph and run state
    └── useRunSwarm.ts           # Client-side run and SSE handling
```

## Engineering notes

This maintained version focuses on the core agent-swarm experience and includes these implementation changes:

- Kafka is optional, so the application can run with Redis alone.
- The model fallback pools have been refreshed and can be overridden per role.
- If the validator cannot review an output, Murmur marks it **not reviewed** instead of treating it as approved.
- Failed tasks do not pass placeholder output downstream; dependent tasks are skipped and the synthesizer is told what is missing.
- Automated tests cover the scheduler, validator, model-stream fallback, and Kafka integration.

## License

This project is distributed under the MIT License. See [LICENSE](LICENSE) for the full license text.
