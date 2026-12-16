import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import { handleBreakSync } from '../lib/break-sync.mjs';

/* Sync for the break notebook at /break/. All logic lives in
 * ../lib/break-sync.mjs; this file only binds it to Netlify Blobs. The store
 * is separate from the calorie tracker's, so the two apps never touch each
 * other's data even if you use the same passphrase. */

export default async (req: Request) =>
  handleBreakSync(req, getStore({ name: 'break-notebook', consistency: 'strong' }));

export const config: Config = { path: '/api/break' };
