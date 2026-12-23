// API base config. REST and MCP share one host.
// Primary host is a build target; site copy never claims API live before
// deployment is verified. Fallback covers networks where workers.dev
// is unreachable, and vice versa.
window.SHADOWLORE_API_BASE = 'https://api.shadowlore.life';
window.SHADOWLORE_API_FALLBACK = 'https://shadowlore-api.houseartbase.workers.dev';
window.SHADOWLORE_MCP_URL = 'https://api.shadowlore.life/mcp';
window.SHADOWLORE_MCP_FALLBACK = 'https://shadowlore-api.houseartbase.workers.dev/mcp';
