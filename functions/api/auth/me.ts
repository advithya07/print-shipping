import type { Env } from '../_lib/db';
import { getCurrentUser } from '../_lib/auth';
import { badRequest, json, publicUser, unauthorized } from '../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  if (!user) return json({ user: null, googleEnabled });
  return json({ user: publicUser(user), googleEnabled });
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  const body = (await request.json().catch(() => ({}))) as { name?: string; phone?: string };
  const name = String(body.name ?? user.name).trim();
  const phone = String(body.phone ?? user.phone ?? '').trim().slice(0, 20);
  if (name.length < 2 || name.length > 80) return badRequest('Name must be 2 to 80 characters.');
  await env.DB.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').bind(name, phone, user.id).run();
  return json({ user: { ...publicUser(user), name, phone } });
};
