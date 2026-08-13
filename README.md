# Homework Helper

A multi-agent homework helper for the broad K-12 BC curriculum. An orchestrator reads each prompt and sends it to the most relevant specialist.

## Agents

- Math
- Science
- English
- Social Studies
- Computer Science

Each agent lives in its own file under `agents/` and makes its own call through the shared Vibe LLM client. The orchestrator first makes a routing call, then delegates the conversation to one specialist. The selected agent is shown in the chat.

## Run it

Requires Node.js 18 or newer.

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

The server uses the provided Vibe proxy endpoint and keeps its authorization header out of the browser. Use `npm run dev` for Node's watch mode during development.
