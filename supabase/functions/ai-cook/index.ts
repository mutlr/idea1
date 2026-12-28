import { handle } from './handler.js';

const env = Deno.env.toObject();
// Newer projects list their keys as JSON; older ones have one variable for each.
const key = (list: string, old: string) => (env[list] ? JSON.parse(env[list]).default : env[old]);
const config = {
  url: env.SUPABASE_URL,
  publicKey: key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
  secretKey: key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
  aiKey: env.GEMINI_API_KEY,
  model: env.GEMINI_MODEL,
  origin: env.APP_ORIGIN,
  dailyLimit: Number(env.AI_DAILY_LIMIT) || undefined,
};
Deno.serve((request: Request) => handle(request, config));
