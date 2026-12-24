import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { AccountSetupStep, useAccountSetup, useCreateGroup } from '@/state';
import { DomainErrorCode, MemberRole, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const MY_GROUPS = [{ id: GROUP_ID, name: 'Les Lève-tôt', role: MemberRole.ADMIN, memberCount: 3 }];

describe('useAccountSetup', () => {
  it('is loading until the profile is known', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    // A profile request that never answers.
    profileService.getMyProfile.mockReturnValue(new ResultAsync(new Promise(() => undefined)));

    const { result } = await renderHook(() => useAccountSetup(), { wrapper });

    expect(result.current.step).toBe(AccountSetupStep.LOADING);
  });

  it('asks for a first name first', async () => {
    const { groupService, profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(okAsync(null));

    const { result } = await renderHook(() => useAccountSetup(), { wrapper });

    await waitFor(() => expect(result.current.step).toBe(AccountSetupStep.FIRST_NAME));
    expect(groupService.listMyGroups).toHaveBeenCalled();
  });

  it('asks for a group once the first name is set', async () => {
    const { wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useAccountSetup(), { wrapper });

    await waitFor(() => expect(result.current.step).toBe(AccountSetupStep.GROUP));
  });

  it('is ready with a first name and a group', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));

    const { result } = await renderHook(() => useAccountSetup(), { wrapper });

    await waitFor(() => expect(result.current.step).toBe(AccountSetupStep.READY));
  });

  it('shows the group just created before the app', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(
      okAsync({ groupId: GROUP_ID, invitation: { code: 'ABCD2345', expiresAt: '2026-12-30' } }),
    );
    const useSetupAndCreate = () => ({ setup: useAccountSetup(), create: useCreateGroup() });

    const steps: AccountSetupStep[] = [];

    const { result } = await renderHook(
      () => {
        const value = useSetupAndCreate();
        steps.push(value.setup.step);

        return value;
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current.setup.step).toBe(AccountSetupStep.GROUP));
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    await act(() => result.current.create.mutateAsync('Les Lève-tôt'));

    await waitFor(() => expect(result.current.setup.step).toBe(AccountSetupStep.GROUP_CREATED));
    // The groups came back before the creation settled, and the app never showed in between.
    expect(steps).not.toContain(AccountSetupStep.READY);
  });

  it('stays on the app while another group is created', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    groupService.createGroup.mockReturnValue(
      okAsync({
        groupId: toGroupId('group-2')._unsafeUnwrap(),
        invitation: { code: 'ABCD2345', expiresAt: '2026-12-30' },
      }),
    );
    const steps: AccountSetupStep[] = [];

    const { result } = await renderHook(
      () => {
        const value = {
          setup: useAccountSetup(),
          create: useCreateGroup({ isOtherGroup: true }),
        };
        steps.push(value.setup.step);

        return value;
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current.setup.step).toBe(AccountSetupStep.READY));
    await act(() => result.current.create.mutateAsync('Les Couche-tard'));

    await waitFor(() => expect(result.current.create.isSuccess).toBe(true));
    expect(result.current.setup.step).toBe(AccountSetupStep.READY);
    expect(steps).not.toContain(AccountSetupStep.GROUP_CREATED);
  });

  it('gives an error to retry when nothing was ever loaded', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useAccountSetup(), { wrapper });
    await waitFor(() => expect(result.current.step).toBe(AccountSetupStep.ERROR));
    if (result.current.step !== AccountSetupStep.ERROR) {
      throw new Error('expected the error step');
    }
    expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE });
    profileService.getMyProfile.mockReturnValue(okAsync({ firstName: 'Léa' }));
    const { retry } = result.current;
    await act(async () => {
      retry();
    });

    await waitFor(() => expect(result.current.step).toBe(AccountSetupStep.GROUP));
  });

  it('gives an error to retry when the groups cannot be loaded', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    const { result } = await renderHook(() => useAccountSetup(), { wrapper });

    await waitFor(() => expect(result.current.step).toBe(AccountSetupStep.ERROR));
  });
});
