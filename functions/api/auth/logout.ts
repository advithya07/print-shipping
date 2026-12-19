import type { Env } from '../_lib/db';
import { clearSessionCookie, deleteCurrentSession } from '../_lib/auth';
import { json } from '../_lib/db';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  await deleteCurrentSession(request, env);
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(request) });
};
