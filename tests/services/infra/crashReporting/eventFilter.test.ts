import type { ErrorEvent } from '@sentry/react-native';

import { filterEvent } from '@/services/infra/crashReporting/eventFilter';

const REMOVED = '[removed]';

/** Personal data and secrets, in the places where Sentry or an error could put them. */
const PRIVATE_VALUES = [
  'lea@example.com',
  'Léa',
  'iPhone de Léa',
  '12,50',
  'K7PQ2M',
  'eyJhbGciOiJIUzI1NiJ9',
  'taftafgo://auth',
  '192.0.2.1',
  'Nantes',
  '/Users/lea',
] as const;

const createEvent = (changes: Partial<ErrorEvent> = {}): ErrorEvent => ({
  type: undefined,
  event_id: 'a1b2',
  timestamp: 1798000000,
  platform: 'javascript',
  level: 'fatal',
  release: 'com.taftafgo@1.0.0+12',
  dist: '12',
  environment: 'production',
  exception: {
    values: [
      {
        type: 'TypeError',
        value: "Cannot read property 'price' of undefined",
        mechanism: { type: 'onerror', handled: false },
        stacktrace: {
          frames: [
            {
              filename: 'app:///index.android.bundle',
              function: 'validateTrip',
              lineno: 1,
              colno: 4242,
              in_app: true,
            },
          ],
        },
      },
    ],
  },
  contexts: {
    os: { name: 'Android', version: '16' },
    device: { manufacturer: 'Samsung', family: 'Galaxy', model: 'SM-X210' },
  },
  debug_meta: {
    images: [{ type: 'sourcemap', code_file: 'app:///index.android.bundle', debug_id: 'd-1' }],
  },
  ...changes,
});

const createMessageEvent = (value: string, type = 'Error'): ErrorEvent =>
  createEvent({ exception: { values: [{ type, value }] } });

const filterMessage = (value: string, type?: string): string | undefined =>
  filterEvent(createMessageEvent(value, type), {})?.exception?.values?.[0]?.value;

describe('filterEvent', () => {
  it('keeps what is needed to understand a crash', () => {
    const event = createEvent({
      tags: { code: 'unexpected', operation: 'validate_trip', detail: '23514' },
      fingerprint: ['unexpected', 'validate_trip', '23514'],
    });

    expect(filterEvent(event, {})).toEqual(event);
  });

  it('lets no personal data nor secret out, wherever it hides', () => {
    const [email, firstName, phoneName, amount, code, token, link, ip, city, path] = PRIVATE_VALUES;
    const event = createEvent({
      message: `${firstName} owes ${amount}`,
      logentry: { message: email, params: [token] },
      logger: email,
      server_name: phoneName,
      transaction: `${link}?code=${code}`,
      release: `${email} 1.0`,
      dist: firstName,
      environment: email,
      user: { id: code, email, username: firstName, ip_address: ip, geo: { city } },
      request: { url: `${link}?code=${code}`, headers: { Authorization: token } },
      breadcrumbs: [{ message: email, data: { amount } }],
      extra: { amount, body: { firstName } },
      tags: { email, operation: `join ${code} ${firstName}`, detail: email },
      fingerprint: [email, `${firstName} ${amount}`],
      modules: { [path]: '1.0' },
      contexts: {
        device: { name: phoneName, model: email, id: code },
        os: { name: 'iOS', version: '26.1', kernel_version: path },
        app: { app_identifier: email },
        culture: { timezone: city },
      },
      exception: {
        values: [
          {
            type: `Error for ${firstName}`,
            value: `${email}: ${amount}`,
            module: path,
            mechanism: { type: `for ${email}`, handled: false, data: { token }, source: email },
            stacktrace: {
              frames: [
                {
                  filename: `${path}/index.js`,
                  abs_path: path,
                  function: `open("${email}")`,
                  module: path,
                  context_line: `const email = "${email}"`,
                  pre_context: [firstName],
                  post_context: [amount],
                  vars: { token },
                },
              ],
            },
          },
        ],
      },
      debug_meta: { images: [{ type: 'sourcemap', code_file: path, debug_id: 'd-1' }] },
      threads: { values: [{ name: phoneName }] },
    });

    const sent = JSON.stringify(filterEvent(event, {}));

    for (const value of PRIVATE_VALUES) {
      expect(sent).not.toContain(value);
    }
  });

  it('leaves out a field that Sentry would add one day', () => {
    const event = { ...createEvent(), newField: 'Léa' } as ErrorEvent;

    expect(Object.keys(filterEvent(event, {}) ?? {}).sort()).toEqual([
      'contexts',
      'debug_meta',
      'dist',
      'environment',
      'event_id',
      'exception',
      'fingerprint',
      'level',
      'platform',
      'release',
      'tags',
      'timestamp',
      'type',
    ]);
  });

  it.each([
    "Cannot read property 'price' of undefined",
    "Cannot set property 'trip.members' of null",
    "Property 'crypto' doesn't exist",
    'services.tripService is not a function (it is undefined)',
    'undefined is not a function',
  ])('keeps the message of the JavaScript engine: %s', (message) => {
    expect(filterMessage(message, 'TypeError')).toBe(message);
  });

  it.each([
    'Unknown user lea@example.com',
    "Cannot read property 'Léa' of undefined",
    "Cannot read property 'lea@example.com' of undefined",
    "Cannot read property '1250' of undefined",
    "Cannot read property 'K7PQ2M' of undefined",
    "Cannot read property 'price' of undefined for Alix",
    'Trip of 12,50 € refused',
    'JSON Parse error: Unexpected token: Alix',
    'Invalid base URL: taftafgo://auth?code=123456',
    'No route for www.example.com/join/KPQM',
    'eyJhbGciOiJIUzI1NiJ9.e30.x',
    "Property 'crypto' doesn't exist\nlea@example.com",
  ])('removes any other message, even in an error of the engine: %s', (message) => {
    expect(filterMessage(message, 'TypeError')).toBe(REMOVED);
  });

  it('keeps the message that the app wrote, and only that one', () => {
    const tags = { code: 'unexpected', operation: 'validate_trip', detail: '23514' };
    const event = createMessageEvent('validate_trip 23514');

    expect(filterEvent({ ...event, tags }, {})?.exception?.values?.[0]?.value).toBe(
      'validate_trip 23514',
    );
    expect(filterEvent(event, {})?.exception?.values?.[0]?.value).toBe(REMOVED);
  });

  it('cleans the cause of an error like the error itself', () => {
    const event = createEvent({
      exception: {
        values: [
          { type: 'Error', value: 'Mail to lea@example.com refused' },
          { type: 'TypeError', value: 'undefined is not a function' },
        ],
      },
    });

    expect(filterEvent(event, {})?.exception?.values?.map(({ value }) => value)).toEqual([
      REMOVED,
      'undefined is not a function',
    ]);
  });

  it('keeps no line of the message among the calls of the stack', () => {
    const call = { filename: 'app:///index.android.bundle', function: 'open', lineno: 1, colno: 7 };
    const frames = [
      { filename: 'app:///index.android.bundle', function: 'Martin' },
      { filename: 'app:///index.android.bundle', function: 'Lea Martin', lineno: 2, colno: 3 },
      { filename: 'native', function: 'Martin', platform: 'javascript' },
      call,
    ];
    const event = createEvent({
      exception: { values: [{ type: 'Error', stacktrace: { frames } }] },
    });

    const sent = filterEvent(event, {})?.exception?.values?.[0]?.stacktrace?.frames;

    expect(sent).toHaveLength(2);
    expect(sent?.[1]).toEqual(call);
    expect(JSON.stringify(sent)).not.toContain('Martin');
  });

  it('keeps the frames of the native code, with their platform', () => {
    const frame = {
      filename: 'MainActivity.kt',
      function: 'com.taftafgo.MainActivity.onCreate',
      platform: 'java',
      lineno: 12,
      in_app: true,
    };
    const event = createEvent({
      exception: { values: [{ type: 'java.lang.Error', stacktrace: { frames: [frame] } }] },
    });

    expect(filterEvent(event, {})?.exception?.values?.[0]?.stacktrace?.frames).toEqual([frame]);
  });

  it('removes the files attached to the event', () => {
    const hint = { attachments: [{ filename: 'screenshot.png', data: 'pixels' }] };

    filterEvent(createEvent(), hint);

    expect(hint.attachments).toEqual([]);
  });

  it('accepts an event with almost nothing in it', () => {
    expect(filterEvent({ type: undefined }, {})).toMatchObject({ tags: {} });
  });

  it('sends nothing of an event that it cannot clean', () => {
    const event = createEvent({ exception: { values: 'lea@example.com' as unknown as [] } });

    expect(filterEvent(event, {})).toBeNull();
  });
});
