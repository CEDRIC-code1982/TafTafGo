import type { ErrorEvent, Exception, SeverityLevel, StackFrame } from '@sentry/react-native';

import type { EventFilter } from './types';

const REMOVED = '[removed]';
const LEVELS: readonly SeverityLevel[] = ['fatal', 'error', 'warning', 'log', 'info', 'debug'];
const KEPT_TAGS = ['code', 'operation', 'detail'] as const;

/** Name of an error class or of a mechanism, such as 'TypeError'. */
const TYPE_SHAPE = /^[A-Za-z0-9_.:$-]{1,80}$/;
/** Value of a tag: a code or a name from the code, never a sentence nor an address. */
const TAG_SHAPE = /^[A-Za-z0-9_.]{1,60}$/;
/** Name of a function, without any space: a sentence is not one. */
const FUNCTION_SHAPE = /^[\w$.<>?]{1,120}$/;
const NATIVE_PLATFORMS: readonly unknown[] = ['java', 'cocoa', 'native'];
/** The bundle or a bytecode file, or the source file of a native frame: no path of the phone. */
const FILE_SHAPE =
  /^(?:app:\/\/\/[\w./-]{1,200}|native|\[native code\]|[\w$-]{1,80}\.(?:java|kt|m|mm|swift|c|cc|cpp))$/;
/** Name or version of a system or of a phone model, such as '17.2' or 'iPhone14,5'. */
const DEVICE_SHAPE = /^[\w .,()+/-]{1,60}$/;
/** Version of the app, such as 'com.taftafgo@1.0.0+12'. */
const BUILD_SHAPE = /^[\w.@+-]{1,100}$/;

// A name written in the code: no digit, no space, 40 characters at most.
const CODE_NAME = '[A-Za-z_$][A-Za-z_$.]{0,39}';
/** The only messages let through. Their variable part is a name from the code, never a value. */
const KNOWN_MESSAGES: readonly RegExp[] = [
  new RegExp(`^Cannot (?:read|set) property '${CODE_NAME}' of (?:undefined|null)$`),
  new RegExp(`^Property '${CODE_NAME}' doesn't exist$`),
  new RegExp(`^${CODE_NAME} is not a function \\(it is (?:undefined|null)\\)$`),
  /^(?:undefined|null) is not a function$/,
];

type Tags = Partial<Record<(typeof KEPT_TAGS)[number], string>>;

const keepShape = (value: unknown, shape: RegExp): string | undefined =>
  typeof value === 'string' && shape.test(value) ? value : undefined;

const cleanTags = (tags: ErrorEvent['tags']): Tags => {
  const cleaned: Tags = {};
  for (const name of KEPT_TAGS) {
    const value = keepShape(tags?.[name], TAG_SHAPE);
    if (value !== undefined) {
      cleaned[name] = value;
    }
  }

  return cleaned;
};

/** Message of an error reported by the app: it only repeats its tags. */
export const describeOperation = (operation?: string, detail?: string): string =>
  [operation, detail].filter((word) => word !== undefined).join(' ');

/** Drops any message of another shape: it could quote an address, a link, a code or a token. */
const cleanMessage = (message: string | undefined, tags: Tags): string => {
  if (message === undefined) {
    return REMOVED;
  }

  const isOwnMessage = message === describeOperation(tags.operation, tags.detail);
  const isKnown = isOwnMessage || KNOWN_MESSAGES.some((shape) => shape.test(message));

  return isKnown ? message : REMOVED;
};

/**
 * Sentry reads the stack as text, the message included: a line of a long message may pass for a
 * call. A real call of the JavaScript code has a position, which such a line has not.
 */
const isRealCall = (frame: StackFrame): boolean =>
  NATIVE_PLATFORMS.includes(frame.platform) ||
  frame.lineno !== undefined ||
  frame.colno !== undefined;

const cleanFrame = (frame: StackFrame): StackFrame => ({
  filename: keepShape(frame.filename, FILE_SHAPE),
  function: keepShape(frame.function, FUNCTION_SHAPE),
  // The platform of a native frame, for Sentry not to look for it in the JavaScript bundle.
  platform: keepShape(frame.platform, TYPE_SHAPE),
  lineno: frame.lineno,
  colno: frame.colno,
  in_app: frame.in_app,
});

const cleanException = (exception: Exception, tags: Tags): Exception => ({
  type: keepShape(exception.type, TYPE_SHAPE) ?? REMOVED,
  value: cleanMessage(exception.value, tags),
  // Sentry tells a crash from a caught error by these two fields.
  mechanism: exception.mechanism && {
    type: keepShape(exception.mechanism.type, TYPE_SHAPE) ?? 'generic',
    handled: exception.mechanism.handled,
  },
  stacktrace: exception.stacktrace && {
    frames: exception.stacktrace.frames?.filter(isRealCall).map(cleanFrame),
  },
});

/** The ids of the source maps, without which the stack stays unreadable. */
const cleanDebugMeta = (debugMeta: ErrorEvent['debug_meta']): ErrorEvent['debug_meta'] => {
  const images: NonNullable<NonNullable<ErrorEvent['debug_meta']>['images']> = [];
  for (const image of debugMeta?.images ?? []) {
    if (image.type === 'sourcemap') {
      const { type, code_file, debug_id } = image;
      images.push({ type, code_file: keepShape(code_file, FILE_SHAPE) ?? REMOVED, debug_id });
    }
  }

  return { images };
};

const cleanContexts = (contexts: ErrorEvent['contexts']): ErrorEvent['contexts'] => ({
  os: {
    name: keepShape(contexts?.os?.name, DEVICE_SHAPE),
    version: keepShape(contexts?.os?.version, DEVICE_SHAPE),
  },
  device: {
    manufacturer: keepShape(contexts?.device?.manufacturer, DEVICE_SHAPE),
    family: keepShape(contexts?.device?.family, DEVICE_SHAPE),
    model: keepShape(contexts?.device?.model, DEVICE_SHAPE),
  },
});

const cleanEvent = (event: ErrorEvent): ErrorEvent => {
  const tags = cleanTags(event.tags);

  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: keepShape(event.platform, TYPE_SHAPE),
    level: LEVELS.find((level) => level === event.level),
    release: keepShape(event.release, BUILD_SHAPE),
    dist: keepShape(event.dist, BUILD_SHAPE),
    environment: keepShape(event.environment, TAG_SHAPE),
    exception: {
      values: event.exception?.values?.map((exception) => cleanException(exception, tags)),
    },
    fingerprint: event.fingerprint?.filter((part) => TAG_SHAPE.test(part)),
    tags,
    contexts: cleanContexts(event.contexts),
    debug_meta: cleanDebugMeta(event.debug_meta),
  };
};

/**
 * Last step before a report leaves the phone. Builds a new event out of the fields listed above
 * and never copies the original one, so that a field Sentry adds one day stays out by default.
 * An event that cannot be cleaned is not sent.
 */
export const filterEvent: EventFilter = (event, hint) => {
  try {
    // The attachments travel next to the event, out of reach of the cleaning below.
    hint.attachments = [];

    return cleanEvent(event);
  } catch {
    return null;
  }
};
