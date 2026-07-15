// Copy this file to `ai-config.js` and fill values to enable client-side AI calls.
// WARNING: Storing API keys in client-side JS is insecure for production. Prefer a server proxy.

// Example for OpenAI via a simple proxy endpoint you control:
// window.AI_CONFIG = {
//   provider: 'openai',
//   endpoint: 'https://your-proxy.example.com/openai', // POST
//   model: 'gpt-4o-mini',
// };

// Example for direct fetch to OpenAI (not recommended):
// window.AI_CONFIG = {
//   provider: 'openai-direct',
//   apiKey: 'sk-xxxxx', // DO NOT commit real keys
//   model: 'gpt-4o-mini',
// };

// Example for other providers: set provider and endpoint accordingly.

// Default proxy config (recommended for local development)
window.AI_CONFIG = {
  provider: 'proxy',
  endpoint: 'http://localhost:3000/openai',
  model: 'gpt-4o-mini'
};
