// scripts/make-postman.mjs
//
// Builds the Postman collection of the backend calls (task GP-84) from
// docs/api-contract.md, so the collection can never forget a function or use a
// wrong input name. Postman is a free program for trying web calls by hand.
//
//   node scripts/make-postman.mjs          writes the two files in supabase/postman/
//   node scripts/make-postman.mjs --check  only checks that they are up to date
//                                          (npm run check:sync does this)
//
// The files hold NO keys, passwords or project addresses: those are typed into
// the Postman "environment" on your own computer.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const COLLECTION_FILE = 'supabase/postman/garmentpulse.postman_collection.json';
export const ENVIRONMENT_FILE = 'supabase/postman/garmentpulse.postman_environment.json';

// ---- What to type into the body for each input --------------------------------
// {{name}} is a Postman variable. Ids are filled by hand or by the "saves" below.
const VALUE_FOR_INPUT = {
  code: '{{code}}',
  factory_name: '{{factory_name}}',
  factory_key: '{{factory_key}}',
  factory_id: '{{factory_id}}',
  role: 'technician',
  machine_id: '{{machine_id}}',
  description: 'The needle keeps breaking',
  report_id: '{{report_id}}',
  technician_id: '{{technician_id}}',
  status: 'in_progress',
  expense_id: '{{expense_id}}',
  part_type_id: '{{part_type_id}}',
  machine_type_id: '{{machine_type_id}}',
  worker_id: '{{worker_id}}',
  person_id: '{{person_id}}',
  banned: true,
  floor_number: 4,
  amount: 100,
  reason: 'New needles',
  decision: 'approved',
  name: 'Postman test',
  layout: {
    floors: [{ number: 4, name: 'Postman floor' }],
    machine_types: [{ name: 'Postman layout type' }],
    machines: [
      { name: 'Postman layout machine', type: 'Postman layout type', floor: 4, seat: 'A1' },
    ],
  },
  assignments: [{ worker_id: '{{worker_id}}', machine_id: '{{machine_id}}' }],
};
// Where one function needs a different value than the table above.
const VALUE_FOR_CALL = {
  update_job_status: { status: 'in_progress' },
  set_part_limit: { amount: 500 },
  set_expense_limit: { amount: 500 },
  add_machine_type: { name: 'Postman type' },
  rename_machine_type: { name: 'Postman type renamed' },
  add_part_type: { name: 'Postman part' },
  add_machine: { name: 'Postman machine' },
  update_machine: { name: 'Postman machine' },
};
// After a call, remember a value from its answer in an environment variable, so
// the next call can use it. [variable, JavaScript to read it from `answer`]
const SAVES = {
  create_report: ['report_id', 'answer.id'],
  admin_create_factory: ['factory_key', 'answer.key'],
  admin_new_factory_key: ['factory_key', 'answer.key'],
  admin_list_factories: ['factory_id', 'answer[0] && answer[0].id'],
  create_invite_code: ['code', 'answer.code'],
  add_machine: ['machine_id', 'answer.id'],
  add_machine_type: ['machine_type_id', 'answer.id'],
  add_part_type: ['part_type_id', 'answer.id'],
  submit_expense: ['expense_id', 'answer.id'],
  list_machines: ['machine_id', 'answer[0] && answer[0].id'],
  list_technicians: ['technician_id', 'answer[0] && answer[0].id'],
  list_part_types: ['part_type_id', 'answer[0] && answer[0].id'],
  list_workers: ['worker_id', 'answer[0] && answer[0].id'],
  list_reports: ['report_id', 'answer[0] && answer[0].id'],
  list_expenses: ['expense_id', 'answer[0] && answer[0].id'],
};

const ENVIRONMENT_VARIABLES = [
  ['url', 'The project address, like https://abc.supabase.co (from your private .env file)'],
  ['publishable_key', 'The PUBLIC key (from your private .env file). Never the secret key.'],
  ['email', 'The email of the person to log in as'],
  ['password', 'Their password'],
  ['access_token', 'Filled by the Log in request'],
  ['code', 'An invite code (filled by Create invite code)'],
  ['factory_name', 'The name of a factory an admin made'],
  ['factory_key', 'Its pass key (filled by admin_create_factory)'],
  ['factory_id', ''],
  ['report_id', ''],
  ['machine_id', ''],
  ['technician_id', ''],
  ['expense_id', ''],
  ['part_type_id', ''],
  ['machine_type_id', ''],
  ['worker_id', ''],
];

// ---- Reading the contract -----------------------------------------------------
function readContract() {
  // Line endings are made the same (LF) so Windows and CI produce the same file.
  const text = readFileSync(join(root, 'docs/api-contract.md'), 'utf8').replace(/\r\n/g, '\n');
  const sections = [];
  let section = null;
  const seen = new Map();
  for (const line of text.split('\n')) {
    const s = line.match(/^### (4\.\d+) (.+)$/);
    if (s) {
      section = { title: `${s[1]} ${s[2].replace(/\s*\(.*$/, '').trim()}`, calls: [] };
      sections.push(section);
      continue;
    }
    const h = line.match(/^#### `([a-z_]+)\(([^)]*)\)`(?: — (.*))?$/);
    if (h && section) {
      const inputs = h[2]
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const call = {
        name: h[1],
        inputs: inputs.map((x) => ({ name: x.replace('?', ''), optional: x.endsWith('?') })),
        who: (h[3] ?? '').replace(/\*\*/g, ''),
      };
      // A function written twice in the contract (an older form first): keep the last.
      if (seen.has(h[1]))
        seen.get(h[1]).calls = seen.get(h[1]).calls.filter((c) => c.name !== h[1]);
      seen.set(h[1], section);
      section.calls.push(call);
    }
  }
  return sections.filter((s) => s.calls.length > 0 || s.title.startsWith('4.13'));
}

// ---- Postman pieces -----------------------------------------------------------
const header = (key, value) => ({ key, value, type: 'text' });
const API_KEY = header('apikey', '{{publishable_key}}');
const LOGGED_IN = [API_KEY, header('Authorization', 'Bearer {{access_token}}')];
const JSON_BODY = header('Content-Type', 'application/json');

function request(name, description, method, path, headers, body, script) {
  const parts = path.split('?');
  return {
    name,
    ...(script
      ? { event: [{ listen: 'test', script: { type: 'text/javascript', exec: script } }] }
      : {}),
    request: {
      method,
      header: headers,
      ...(body === undefined
        ? {}
        : {
            body: {
              mode: 'raw',
              raw: JSON.stringify(body, null, 2),
              options: { raw: { language: 'json' } },
            },
          }),
      url: {
        raw: `{{url}}${path}`,
        host: ['{{url}}'],
        path: parts[0].split('/').filter(Boolean),
        ...(parts[1]
          ? {
              query: parts[1]
                .split('&')
                .map((q) => ({ key: q.split('=')[0], value: q.split('=')[1] })),
            }
          : {}),
      },
      description,
    },
  };
}

const TEST_OK = [
  "pm.test('The call worked (status 2xx)', function () { pm.expect(pm.response.code).to.be.within(200, 299); });",
  "if (pm.response.code >= 400) { console.log('Error code from the backend:', pm.response.text()); }",
];

function rpcRequest(call) {
  const body = {};
  for (const input of call.inputs) {
    if (input.optional) continue;
    const value = VALUE_FOR_CALL[call.name]?.[input.name] ?? VALUE_FOR_INPUT[input.name];
    if (value === undefined)
      throw new Error(`no example value for input "${input.name}" of ${call.name}`);
    body[input.name] = value;
  }
  const optional = call.inputs.filter((i) => i.optional).map((i) => i.name);
  const description =
    `Who may call it: ${call.who || 'see the contract'}.\n\n` +
    (optional.length
      ? `Optional inputs you may add to the body: ${optional.join(', ')}.\n\n`
      : '') +
    'The exact rules and error codes are in docs/api-contract.md. A failed call answers with a short CAPITAL code in "message".';
  const script = [...TEST_OK];
  const save = SAVES[call.name];
  if (save) {
    script.push(
      'try {',
      '  const answer = pm.response.json();',
      `  const value = ${save[1]};`,
      `  if (value) pm.environment.set('${save[0]}', value);`,
      '} catch (e) {}',
    );
  }
  // The code check works before login, so it needs the public key only.
  const headers = ['check_invite_code', 'check_factory_key'].includes(call.name)
    ? [API_KEY, JSON_BODY]
    : [...LOGGED_IN, JSON_BODY];
  return request(
    `${call.name}(${call.inputs.map((i) => i.name + (i.optional ? '?' : '')).join(', ')})`,
    description,
    'POST',
    `/rest/v1/rpc/${call.name}`,
    headers,
    body,
    script,
  );
}

function authFolder() {
  return {
    name: '0 Log in and sign up',
    description:
      'Start here. Run "Log in" with the email and password of the person you want to be. It saves the login in {{access_token}}, and every other request uses it.',
    item: [
      request(
        'Log in (email and password)',
        'Fill the "email" and "password" variables of your environment first. Saves access_token.',
        'POST',
        '/auth/v1/token?grant_type=password',
        [API_KEY, JSON_BODY],
        { email: '{{email}}', password: '{{password}}' },
        [
          "pm.test('Logged in', function () { pm.expect(pm.response.code).to.equal(200); });",
          'if (pm.response.code === 200) { pm.environment.set("access_token", pm.response.json().access_token); }',
        ],
      ),
      request(
        'Sign up with an invite code',
        'First run check_invite_code. The code decides the role; nobody chooses their own. Saves the login.',
        'POST',
        '/auth/v1/signup',
        [API_KEY, JSON_BODY],
        {
          email: 'new.person@example.com',
          password: 'a-password-of-6-or-more',
          data: { display_name: 'New Person', invite_code: '{{code}}' },
        },
        [
          "pm.test('Signed up', function () { pm.expect(pm.response.code).to.be.within(200, 299); });",
          'try { const t = pm.response.json().access_token; if (t) pm.environment.set("access_token", t); } catch (e) {}',
        ],
      ),
      request(
        'Register the owner of a factory (with its pass key)',
        'No invite code is sent. An admin makes the factory and key first. Contract section 4.10.',
        'POST',
        '/auth/v1/signup',
        [API_KEY, JSON_BODY],
        {
          email: 'founder@example.com',
          password: 'a-password-of-6-or-more',
          data: {
            factory_name: '{{factory_name}}',
            factory_key: '{{factory_key}}',
            display_name: 'Founder',
          },
        },
        [
          "pm.test('Registered', function () { pm.expect(pm.response.code).to.be.within(200, 299); });",
          'try { const t = pm.response.json().access_token; if (t) pm.environment.set("access_token", t); } catch (e) {}',
        ],
      ),
      request(
        'Log out',
        'Ends the login on the server.',
        'POST',
        '/auth/v1/logout',
        LOGGED_IN,
        undefined,
        [
          "pm.test('Logged out', function () { pm.expect(pm.response.code).to.be.within(200, 299); });",
        ],
      ),
    ],
  };
}

function chatbotItem() {
  return request(
    'Chatbot: assistant (Edge Function)',
    'Asks the AI helper (contract section 4.11). The answer is a suggestion and may be wrong.',
    'POST',
    '/functions/v1/assistant',
    [...LOGGED_IN, JSON_BODY],
    { message: 'Which machines are down?', language: 'en' },
    TEST_OK,
  );
}

function designLayoutItem() {
  return request(
    'AI layout: design_layout (Edge Function)',
    'Asks the AI to PROPOSE a layout (contract section 4.13). Manager only. It saves nothing.',
    'POST',
    '/functions/v1/design_layout',
    [...LOGGED_IN, JSON_BODY],
    {
      floor_count: 1,
      rows_per_floor: 2,
      seats_per_row: 10,
      machine_types: [{ name: 'Sewing', count: 3 }],
      description: '',
    },
    TEST_OK,
  );
}

export function build() {
  const sections = readContract();
  const folders = [authFolder()];
  for (const section of sections) {
    const items = section.calls.map(rpcRequest);
    if (section.title.startsWith('4.11')) items.push(chatbotItem());
    if (section.title.startsWith('4.13')) items.push(designLayoutItem());
    folders.push({ name: section.title, item: items });
  }
  const collection = {
    info: {
      name: 'GarmentPulse backend',
      description:
        'Every backend call of GarmentPulse (docs/api-contract.md), ready to try by hand. Made by scripts/make-postman.mjs: do not edit by hand. See supabase/postman/README.md.',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: folders,
  };
  const environment = {
    name: 'GarmentPulse (fill in url and publishable_key)',
    values: ENVIRONMENT_VARIABLES.map(([key, description]) => ({
      key,
      value: '',
      type: key === 'password' || key === 'access_token' ? 'secret' : 'default',
      description,
      enabled: true,
    })),
    _postman_variable_scope: 'environment',
  };
  return {
    [COLLECTION_FILE]: JSON.stringify(collection, null, 2) + '\n',
    [ENVIRONMENT_FILE]: JSON.stringify(environment, null, 2) + '\n',
  };
}

// ---- Run as a program ---------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = build();
  const check = process.argv.includes('--check');
  let stale = false;
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    if (check) {
      if (!existsSync(full) || readFileSync(full, 'utf8') !== text) {
        console.log(`out of date: ${path}`);
        stale = true;
      }
    } else {
      writeFileSync(full, text);
      console.log(`written: ${path}`);
    }
  }
  if (check) {
    if (stale) {
      console.log('Run: node scripts/make-postman.mjs');
      process.exit(1);
    }
    console.log('postman collection is up to date');
  }
}
