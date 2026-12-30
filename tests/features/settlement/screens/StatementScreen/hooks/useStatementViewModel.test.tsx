import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ResultAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aClosedMonth, aMonth } from '../../../../../utils/settlementFixtures';
import { useStatementViewModel } from '@/features/settlement/screens/StatementScreen/hooks/useStatementViewModel';
import type { StatementViewModel } from '@/features/settlement/screens/StatementScreen/types';
import { FR } from '@/locales';
import { DomainErrorCode, type StatementError } from '@taftafgo/domain/types';

const { groupId } = aClosedMonth();
const NOVEMBER = aMonth('2026-11-01');

const renderViewModel = async (today?: string) => {
  const { statementService, wrapper } = createAccountStateWrapper(today);
  const { result } = await renderHook(() => useStatementViewModel(groupId, NOVEMBER), { wrapper });

  return { result, statementService };
};

const typeNames = async (
  result: { current: StatementViewModel },
  employeeName: string,
  employerName: string,
) => {
  await act(async () => {
    result.current.onChangeEmployeeName(employeeName);
  });
  await act(async () => {
    result.current.onChangeEmployerName(employerName);
  });
};

const submit = async (result: { current: StatementViewModel }) => {
  await act(async () => {
    result.current.onSubmit();
  });
};

describe('useStatementViewModel', () => {
  it('names the month and starts blank', async () => {
    const { result } = await renderViewModel();

    expect(result.current).toEqual(
      expect.objectContaining({
        title: 'Relevé de novembre',
        employeeName: '',
        employerName: '',
        maxLength: 100,
        error: null,
        isCreating: false,
      }),
    );
  });

  it('names the year of a month of another year', async () => {
    const { result } = await renderViewModel('2027-01-04');

    await waitFor(() => expect(result.current.title).toBe('Relevé de novembre 2026'));
  });

  it('asks for both names, each on its field, before creating anything', async () => {
    const { result, statementService } = await renderViewModel();

    await submit(result);

    await waitFor(() => expect(result.current.employeeError).toBe(FR.statement.employeeRequired));
    expect(result.current.employerError).toBe(FR.statement.employerRequired);
    expect(result.current.error).toBeNull();
    expect(statementService.createStatement).not.toHaveBeenCalled();
  });

  it('drops the error of a field once it is filled, and only that one', async () => {
    const { result } = await renderViewModel();
    await submit(result);
    await waitFor(() => expect(result.current.employeeError).toBe(FR.statement.employeeRequired));

    await act(async () => {
      result.current.onChangeEmployeeName('Alix Martin');
    });

    await waitFor(() => expect(result.current.employeeError).toBeUndefined());
    expect(result.current.employerError).toBe(FR.statement.employerRequired);
  });

  it('creates the statement of the month with the names without their surrounding spaces', async () => {
    const { result, statementService } = await renderViewModel();
    await typeNames(result, ' Alix Martin ', ' Atelier des Lilas ');

    await submit(result);

    await waitFor(() => expect(statementService.createStatement).toHaveBeenCalledTimes(1));
    expect(statementService.createStatement).toHaveBeenCalledWith({
      groupId,
      month: NOVEMBER,
      employeeName: 'Alix Martin',
      employerName: 'Atelier des Lilas',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it('keeps the form as it was once the share sheet is closed', async () => {
    const { result, statementService } = await renderViewModel();
    await typeNames(result, 'Alix Martin', 'Atelier des Lilas');

    await submit(result);
    await waitFor(() => expect(statementService.createStatement).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.isCreating).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.employeeName).toBe('Alix Martin');
    expect(result.current.employerName).toBe('Atelier des Lilas');
  });

  it('is busy while the statement is created', async () => {
    const { result, statementService } = await renderViewModel();
    statementService.createStatement.mockReturnValue(
      new ResultAsync<void, StatementError>(new Promise(() => undefined)),
    );
    await typeNames(result, 'Alix Martin', 'Atelier des Lilas');

    await submit(result);

    await waitFor(() => expect(result.current.isCreating).toBe(true));
  });

  it('says why the statement was not created, until either name changes', async () => {
    const { result, statementService } = await renderViewModel();
    statementService.createStatement.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    await typeNames(result, 'Alix Martin', 'Atelier des Lilas');

    await submit(result);
    await waitFor(() => expect(result.current.error).toBe(FR.statement.offline));
    await act(async () => {
      result.current.onChangeEmployeeName('Alix Durand');
    });
    await waitFor(() => expect(result.current.error).toBeNull());

    await submit(result);
    await waitFor(() => expect(result.current.error).toBe(FR.statement.offline));
    await act(async () => {
      result.current.onChangeEmployerName('Atelier des Roses');
    });
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});
