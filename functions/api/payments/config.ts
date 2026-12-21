import type { Env } from '../_lib/db';
import { json } from '../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const keyId = env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() || '';
  const enabled = Boolean(keyId && keySecret);
  return json({
    razorpayEnabled: enabled,
    keyId: enabled ? keyId : null,
    mode: enabled ? (keyId.startsWith('rzp_live_') ? 'live' : 'test') : null,
  });
};
