AI Integration
==============

This project supports an optional client-side AI integration.

1) Copy `ai-config.example.js` → `ai-config.js` and set the desired `window.AI_CONFIG`.

2) Recommended: create a small server proxy that holds your OpenAI API key and exposes a safe endpoint, e.g. `/openai`.

Example proxy request body expected by `ai-config.example.js`:
{
  "prompt": "user message",
  "model": "gpt-4o-mini"
}

Response should be JSON: `{ "response": "AI text reply" }`.

Warning: Do NOT put API keys directly in `ai-config.js` for production.

Local proxy quickstart
----------------------

1. Copy `.env.example` → `.env` and set `OPENAI_API_KEY`.

2. Install dependencies and run the server:

```bash
npm install
npm start
```

3. Confirm the proxy is running at `http://localhost:3000/openai`. Then copy `ai-config.example.js` to `ai-config.js` (in the web app root) which already points to `http://localhost:3000/openai`.

4. Reload the web app; it will call the proxy for AI replies.

Security note: this proxy is for development only. For production, deploy a server with proper rate limits and authentication.
