import { err, errAsync, ok, ResultAsync } from 'neverthrow';

import { createFakeServices, createFakeStatementService } from './utils/fakeServices';
import { bootstrap } from '@/bootstrap';
import { EnvErrorCode, readEnv } from '@/core/env';
import { errorReporter } from '@/crashReporting';
import { createServiceContainer } from '@/services/serviceContainer';
import { DomainErrorCode, type StatementError } from '@taftafgo/domain/types';

jest.mock('@/core/env', () => ({
  ...jest.requireActual<typeof import('@/core/env')>('@/core/env'),
  readEnv: jest.fn(),
}));
jest.mock('@/crashReporting', () => ({ errorReporter: { report: jest.fn() } }));
// The real container builds the services over native modules, which Jest does not have.
jest.mock('@/services/serviceContainer', () => ({ createServiceContainer: jest.fn() }));

const mockReadEnv = readEnv as jest.Mock;
const mockCreateServiceContainer = createServiceContainer as jest.Mock;

const ENV = {
  supabaseUrl: 'https://example.supabase.co',
  supabasePublishableKey: 'sb_publishable_x',
};

const createServices = () => {
  const statementService = createFakeStatementService();
  const services = { ...createFakeServices({ today: jest.fn() }), statementService };
  mockCreateServiceContainer.mockReturnValue(services);

  return { services, statementService };
};

describe('bootstrap', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockReadEnv.mockReturnValue(ok(ENV));
  });

  it('assembles the services with the environment, and deletes the statements left', () => {
    const { services, statementService } = createServices();

    const context = bootstrap()._unsafeUnwrap();

    expect(context.env).toEqual(ENV);
    expect(context.services).toBe(services);
    expect(mockCreateServiceContainer).toHaveBeenCalledWith({ env: ENV });
    expect(statementService.deleteStatements).toHaveBeenCalledTimes(1);
  });

  it('does not wait for the deletion', () => {
    const { services, statementService } = createServices();
    statementService.deleteStatements.mockReturnValue(
      new ResultAsync<void, StatementError>(new Promise(() => undefined)),
    );

    expect(bootstrap()._unsafeUnwrap().services).toBe(services);
  });

  it('starts even when the statements cannot be deleted', () => {
    const { services, statementService } = createServices();
    statementService.deleteStatements.mockReturnValue(
      errAsync({ code: DomainErrorCode.UNEXPECTED }),
    );

    expect(bootstrap()._unsafeUnwrap().services).toBe(services);
  });

  it('builds no service on an invalid environment', () => {
    const envError = { code: EnvErrorCode.INVALID_ENV, issues: ['supabaseUrl: missing'] };
    mockReadEnv.mockReturnValue(err(envError));

    expect(bootstrap()._unsafeUnwrapErr()).toEqual(envError);
    expect(mockCreateServiceContainer).not.toHaveBeenCalled();
  });

  it('reports an invalid environment with the name of the field, never its value', () => {
    const issues = ['supabasePublishableKey: must start with "sb_"', 'supabaseUrl: missing'];
    mockReadEnv.mockReturnValue(err({ code: EnvErrorCode.INVALID_ENV, issues }));

    bootstrap();

    expect(errorReporter.report).toHaveBeenCalledTimes(1);
    expect(errorReporter.report).toHaveBeenCalledWith({
      code: 'invalidEnv',
      operation: 'readEnv',
      detail: 'supabasePublishableKey',
    });
  });

  it('reports nothing when the app starts', () => {
    createServices();

    bootstrap();

    expect(errorReporter.report).not.toHaveBeenCalled();
  });
});
