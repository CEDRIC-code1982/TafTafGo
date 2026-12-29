import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Linking, Share } from 'react-native';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import {
  aGroupDetails,
  aGroupDetailsForAdmin,
  aGroupMember,
} from '../../../../../utils/groupFixtures';
import { SUPPORT_EMAIL } from '@/core/webPages';
import { useGroupViewModel } from '@/features/group/screens/GroupScreen/hooks/useGroupViewModel';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import {
  DomainErrorCode,
  GroupErrorCode,
  MemberRole,
  toGroupId,
  toMemberId,
  type GroupDetails,
  type GroupError,
  type Invitation,
  type MyGroup,
} from '@taftafgo/domain/types';

const FIRST_GROUP: MyGroup = {
  id: toGroupId('group-1')._unsafeUnwrap(),
  name: 'Les Lève-tôt',
  role: MemberRole.ADMIN,
  memberCount: 2,
};
const SECOND_GROUP: MyGroup = {
  id: toGroupId('group-2')._unsafeUnwrap(),
  name: 'Les Couche-tard',
  role: MemberRole.MEMBER,
  memberCount: 1,
};
const SECOND_DETAILS = aGroupDetails({
  id: SECOND_GROUP.id,
  name: SECOND_GROUP.name,
  members: [aGroupMember('lea-2', 'Léa', { isMe: true })],
});

const PAUL_ID = toMemberId('paul')._unsafeUnwrap();

interface SelectionProps {
  groupId?: string;
}

/**
 * The ViewModel for the member of these groups, before anything has loaded. `rerender` changes the
 * group the route asks for.
 */
const renderViewModel = async (groups: MyGroup[], details: GroupDetails = aGroupDetails()) => {
  const accountWrapper = createAccountStateWrapper();
  accountWrapper.groupService.listMyGroups.mockReturnValue(okAsync(groups));
  accountWrapper.groupService.getGroupDetails.mockImplementation((groupId) =>
    okAsync(groupId === SECOND_GROUP.id ? SECOND_DETAILS : details),
  );
  const initialProps: SelectionProps = {};
  const { rerender, result } = await renderHook(
    (props: SelectionProps) => useGroupViewModel(props.groupId),
    { initialProps, wrapper: accountWrapper.wrapper },
  );

  return { ...accountWrapper, rerender, result };
};

/** The same, once the group shows. */
const renderReadyViewModel = async (groups: MyGroup[], details?: GroupDetails) => {
  const rendered = await renderViewModel(groups, details);
  await waitFor(() => expect(rendered.result.current.state.status).toBe(ScreenStatus.READY));

  return rendered;
};

describe('useGroupViewModel', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('opens a message to report a problem, or gives the address until the next refresh', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no mail app'));
    const { result } = await renderReadyViewModel([FIRST_GROUP]);
    expect(result.current.reportError).toBeNull();

    await act(async () => {
      result.current.onReport();
    });

    await waitFor(() =>
      expect(result.current.reportError).toBe(FR.report.openFailed(SUPPORT_EMAIL)),
    );
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining(`mailto:${SUPPORT_EMAIL}`));

    await act(async () => {
      result.current.onRefresh();
    });

    expect(result.current.reportError).toBeNull();
  });

  it('hands the view the only group of the user, without a picker', async () => {
    const { groupService, result } = await renderReadyViewModel([FIRST_GROUP]);

    expect(result.current.title).toBe('Les Lève-tôt');
    expect(result.current.subtitle).toBe('3 membres');
    expect(result.current.groups).toEqual([]);
    expect(groupService.getGroupDetails).toHaveBeenCalledWith(FIRST_GROUP.id);
  });

  it('is titled « Groupe » and loads until the groups are known', async () => {
    const accountWrapper = createAccountStateWrapper();
    accountWrapper.groupService.listMyGroups.mockReturnValue(
      new ResultAsync<MyGroup[], GroupError>(new Promise(() => undefined)),
    );

    const { result } = await renderHook(() => useGroupViewModel(), {
      wrapper: accountWrapper.wrapper,
    });

    expect(result.current.title).toBe('Groupe');
    expect(result.current.subtitle).toBeNull();
    expect(result.current.state.status).toBe(ScreenStatus.LOADING);
  });

  it('shows the error of the groups when they cannot load, and retries them', async () => {
    const accountWrapper = createAccountStateWrapper();
    accountWrapper.groupService.listMyGroups.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    const { result } = await renderHook(() => useGroupViewModel(), {
      wrapper: accountWrapper.wrapper,
    });
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    accountWrapper.groupService.listMyGroups.mockReturnValue(okAsync([FIRST_GROUP]));
    accountWrapper.groupService.getGroupDetails.mockReturnValue(okAsync(aGroupDetails()));

    await act(async () => {
      if (result.current.state.status === ScreenStatus.ERROR) {
        result.current.state.retry();
      }
    });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
  });

  it('shows the error of the group, under the name already known', async () => {
    const accountWrapper = createAccountStateWrapper();
    accountWrapper.groupService.listMyGroups.mockReturnValue(okAsync([FIRST_GROUP]));
    accountWrapper.groupService.getGroupDetails.mockReturnValue(
      errAsync({ code: DomainErrorCode.UNEXPECTED }),
    );

    const { result } = await renderHook(() => useGroupViewModel(), {
      wrapper: accountWrapper.wrapper,
    });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    expect(result.current.title).toBe('Les Lève-tôt');
    expect(result.current.subtitle).toBe('2 membres');
  });

  it('switches to another group', async () => {
    const { rerender, result } = await renderReadyViewModel([FIRST_GROUP, SECOND_GROUP]);
    expect(result.current.groups).toEqual([
      { id: 'group-1', name: 'Les Lève-tôt', isSelected: true },
      { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
    ]);

    await rerender({ groupId: 'group-2' });

    await waitFor(() => expect(result.current.subtitle).toBe('1 membre'));
    expect(result.current.title).toBe('Les Couche-tard');
    expect(result.current.groups.map((group) => group.isSelected)).toEqual([false, true]);
  });

  it('shows the first group in place of one the user is not in', async () => {
    const { rerender, result } = await renderReadyViewModel([FIRST_GROUP, SECOND_GROUP]);

    await rerender({ groupId: 'group-3' });

    expect(result.current.title).toBe('Les Lève-tôt');
    expect(result.current.groups.map((group) => group.isSelected)).toEqual([true, false]);
  });

  it('shares the code with the name of the group', async () => {
    const share = jest.spyOn(Share, 'share').mockRejectedValue(new Error('No app to share to'));
    const { result } = await renderReadyViewModel([FIRST_GROUP]);

    await act(async () => {
      result.current.onShare();
    });

    expect(share).toHaveBeenCalledWith({
      message: 'Rejoins « Les Lève-tôt » sur TafTafGo avec le code ABCD-2345.',
    });
  });

  it('shares nothing without a code', async () => {
    const share = jest.spyOn(Share, 'share');
    const { result } = await renderReadyViewModel(
      [FIRST_GROUP],
      aGroupDetails({ invitation: null }),
    );

    await act(async () => {
      result.current.onShare();
    });

    expect(share).not.toHaveBeenCalled();
  });

  it('stops showing a code that expires while the screen is open', async () => {
    jest.useFakeTimers({ now: Date.parse('2026-12-18T07:00:00Z') });
    const invitation = { code: 'ABCD2345', expiresAt: '2026-12-18T07:00:30Z' };
    const { result } = await renderReadyViewModel([FIRST_GROUP], aGroupDetails({ invitation }));
    expect(result.current.state).toMatchObject({ data: { invitation: { isValid: true } } });

    await act(() => jest.advanceTimersByTime(60_000));

    expect(result.current.state).toMatchObject({ data: { invitation: { isValid: false } } });
  });

  it('shows the new code in place of the old one', async () => {
    const { groupService, result } = await renderReadyViewModel(
      [FIRST_GROUP],
      aGroupDetailsForAdmin(),
    );
    const invitation = { code: 'EFGH6789', expiresAt: '2099-02-01T12:00:00Z' };
    groupService.regenerateInvitation.mockReturnValue(okAsync(invitation));
    groupService.getGroupDetails.mockReturnValue(okAsync(aGroupDetailsForAdmin({ invitation })));

    await act(async () => {
      result.current.onRenew();
    });

    await waitFor(() =>
      expect(result.current.state).toMatchObject({
        data: { invitation: { isValid: true, code: 'EFGH-6789' } },
      }),
    );
    expect(groupService.regenerateInvitation).toHaveBeenCalledWith(FIRST_GROUP.id);
  });

  it('spins only on the group whose code is being created', async () => {
    const { groupService, rerender, result } = await renderReadyViewModel([
      FIRST_GROUP,
      SECOND_GROUP,
    ]);
    groupService.regenerateInvitation.mockReturnValue(
      new ResultAsync<Invitation, GroupError>(new Promise(() => undefined)),
    );

    await act(async () => {
      result.current.onRenew();
    });
    await waitFor(() => expect(result.current.isRenewing).toBe(true));
    await rerender({ groupId: 'group-2' });

    expect(result.current.isRenewing).toBe(false);
  });

  it('explains a refusal on its own group, until the next refresh', async () => {
    const { groupService, rerender, result } = await renderReadyViewModel([
      FIRST_GROUP,
      SECOND_GROUP,
    ]);
    groupService.regenerateInvitation.mockReturnValue(errAsync({ code: GroupErrorCode.NOT_ADMIN }));
    const message = 'Seul l’admin du groupe peut créer un nouveau code.';

    await act(async () => {
      result.current.onRenew();
    });
    await waitFor(() => expect(result.current.actionError).toBe(message));
    await rerender({ groupId: 'group-2' });
    expect(result.current.actionError).toBeNull();
    await rerender({ groupId: 'group-1' });
    expect(result.current.actionError).toBe(message);

    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(result.current.actionError).toBeNull());
  });

  it('loads the groups and the group again on a refresh', async () => {
    const { groupService, result } = await renderReadyViewModel([FIRST_GROUP]);
    expect(result.current.isRefreshing).toBe(false);

    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
    expect(groupService.listMyGroups).toHaveBeenCalledTimes(2);
    expect(groupService.getGroupDetails).toHaveBeenCalledTimes(2);
  });

  it('shows the next group once the user has left this one', async () => {
    const { groupService, result } = await renderReadyViewModel(
      [FIRST_GROUP, SECOND_GROUP],
      aGroupDetailsForAdmin(),
    );
    groupService.leaveGroup.mockReturnValue(okAsync(undefined));
    groupService.listMyGroups.mockReturnValue(okAsync([SECOND_GROUP]));
    await act(async () => {
      result.current.onChooseSuccessor();
    });

    await act(async () => {
      result.current.onLeave(PAUL_ID);
    });

    await waitFor(() => expect(result.current.title).toBe('Les Couche-tard'));
    expect(groupService.leaveGroup).toHaveBeenCalledWith(FIRST_GROUP.id, PAUL_ID);
    expect(result.current.isChoosingSuccessor).toBe(false);
    expect(result.current.isLeaving).toBe(false);
  });

  it('explains why the user cannot leave on its own group, until the next refresh', async () => {
    const { groupService, rerender, result } = await renderReadyViewModel([
      FIRST_GROUP,
      SECOND_GROUP,
    ]);
    groupService.leaveGroup.mockReturnValue(errAsync({ code: GroupErrorCode.TRANSFER_PENDING }));

    await act(async () => {
      result.current.onLeave(null);
    });
    await waitFor(() => expect(result.current.leaveError).not.toBeNull());
    await rerender({ groupId: 'group-2' });
    expect(result.current.leaveError).toBeNull();
    await rerender({ groupId: 'group-1' });
    expect(result.current.leaveError).not.toBeNull();

    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(result.current.leaveError).toBeNull());
  });

  it('keeps the choice of the next admin on its own group, until it is given up', async () => {
    const { rerender, result } = await renderReadyViewModel(
      [FIRST_GROUP, SECOND_GROUP],
      aGroupDetailsForAdmin(),
    );

    await act(async () => {
      result.current.onChooseSuccessor();
    });
    expect(result.current.isChoosingSuccessor).toBe(true);
    await rerender({ groupId: 'group-2' });
    expect(result.current.isChoosingSuccessor).toBe(false);
    await rerender({ groupId: 'group-1' });

    await act(async () => {
      result.current.onCancelLeave();
    });

    expect(result.current.isChoosingSuccessor).toBe(false);
  });

  it('forgets the last refusal when the choice of the next admin starts again', async () => {
    const { groupService, result } = await renderReadyViewModel(
      [FIRST_GROUP],
      aGroupDetailsForAdmin(),
    );
    groupService.leaveGroup.mockReturnValue(errAsync({ code: DomainErrorCode.NOT_FOUND }));
    await act(async () => {
      result.current.onLeave(PAUL_ID);
    });
    await waitFor(() => expect(result.current.leaveError).not.toBeNull());

    await act(async () => {
      result.current.onChooseSuccessor();
    });

    await waitFor(() => expect(result.current.leaveError).toBeNull());
    expect(result.current.isChoosingSuccessor).toBe(true);
  });

  it('tells which member is being removed, on their own group', async () => {
    const { groupService, rerender, result } = await renderReadyViewModel(
      [FIRST_GROUP, SECOND_GROUP],
      aGroupDetailsForAdmin(),
    );
    groupService.removeMember.mockReturnValue(
      new ResultAsync<void, GroupError>(new Promise(() => undefined)),
    );

    await act(async () => {
      result.current.onRemoveMember(PAUL_ID);
    });
    await waitFor(() => expect(result.current.removingMemberId).toBe(PAUL_ID));
    await rerender({ groupId: 'group-2' });

    expect(groupService.removeMember).toHaveBeenCalledWith(PAUL_ID);
    expect(result.current.removingMemberId).toBeNull();
  });

  it('explains why a member could not be removed', async () => {
    const { groupService, result } = await renderReadyViewModel(
      [FIRST_GROUP],
      aGroupDetailsForAdmin(),
    );
    groupService.removeMember.mockReturnValue(errAsync({ code: GroupErrorCode.TRIP_UPCOMING }));

    await act(async () => {
      result.current.onRemoveMember(PAUL_ID);
    });

    await waitFor(() => expect(result.current.memberError).not.toBeNull());
    expect(result.current.removingMemberId).toBeNull();
  });
});
