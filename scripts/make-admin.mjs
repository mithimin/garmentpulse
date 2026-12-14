// scripts/make-admin.mjs
//
// Makes a GarmentPulse ADMIN login (task GP-89). An admin makes factories and
// their pass keys on the website's /admin page, and sees nothing inside them.
// There is no sign-up page for admins: this is the only way, and it needs the
// secret key in the private file .env.secret on your computer.
//
//   node scripts/make-admin.mjs
//
// It asks for an email and a password (the password shows as "*"). Nothing is
// written to any file and no key or password is printed. Use an email that has
// NO GarmentPulse account yet: an admin is never also a factory person.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Reads NAME=value lines of the private file, without ever printing them. */
function readSecrets() {
  const out = {};
  for (const line of readFileSync(join(root, '.env.secret'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

/** Reads one line from the keyboard. With `hidden`, shows "*" instead of the letters. */
function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let text = '';
    const onData = (chunk) => {
      // eslint-disable-next-line no-control-regex
      const input = chunk.toString('utf8').replace(/\u001b\[[0-9;]*[~A-Za-z]/g, '');
      for (const char of input) {
        if (char === '\r' || char === '\n') {
          stdin.removeListener('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          process.stdout.write('\n');
          resolve(text);
          return;
        }
        if (char === '\u0003') {
          stdin.setRawMode(false);
          process.stdout.write('\nStopped.\n');
          process.exit(130);
        }
        if (char === '\u007f' || char === '\b') {
          if (text.length > 0) {
            text = text.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        text += char;
        process.stdout.write(hidden ? '*' : char);
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!process.stdin.isTTY) stop('Run this in a real terminal window (it asks you questions).');

const secrets = readSecrets();
if (!secrets.SUPABASE_URL || !secrets.SUPABASE_SECRET_KEY) {
  stop('.env.secret needs SUPABASE_URL and SUPABASE_SECRET_KEY.');
}

const email = (await ask('Admin email: ')).trim().toLowerCase();
if (!email.includes('@')) stop('That is not an email address.');
const password = await ask('Admin password (12 characters or more): ', { hidden: true });
if (password.length < 12) stop('The password is too short. An admin needs 12 characters or more.');
if ((await ask('Type the password again: ', { hidden: true })) !== password) {
  stop('The two passwords are not the same.');
}

const supabase = createClient(secrets.SUPABASE_URL, secrets.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// 1. "This email may become an admin." Good for 5 minutes and one sign-up.
const approval = await supabase
  .from('approved_admins')
  .upsert({ email, expires_at: new Date(Date.now() + 5 * 60_000).toISOString() });
if (approval.error) stop(`Could not approve the email: ${approval.error.message}`);

// 2. Create the login. The database's sign-up guard turns it into an admin.
const { error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });

// The approval must never stay open, whatever happened.
await supabase.from('approved_admins').delete().eq('email', email);

if (error) stop(`No admin was made: ${error.message}`);
console.log('The admin is ready. Log in on the website at /admin.');
