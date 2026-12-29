import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { isValidElement, type ComponentProps } from 'react';
import type { RefreshControlProps } from 'react-native';

import { GroupView } from '@/features/group/screens/GroupScreen/GroupView';
import type { GroupContent } from '@/features/group/screens/GroupScreen/types';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, toMemberId } from '@taftafgo/domain/types';

type GroupViewProps = ComponentProps<typeof GroupView>;

const LEA_ID = toMemberId('lea')._unsafeUnwrap();
const PAUL_ID = toMemberId('paul')._unsafeUnwrap();
const SAM_ID = toMemberId('sam')._unsafeUnwrap();
const VALID_CONTENT: GroupContent = {
  members: [
    { id: LEA_ID, name: 'Léa', initial: 'L', isAdmin: true, canRemove: false },
    { id: SAM_ID, name: 'Toi', initial: 'S', isAdmin: false, canRemove: false },
  ],
  invitation: {
    isValid: true,
    code: 'ABCD-2345',
    expiryLabel: 'Valable jusqu’au 25 décembre 2026.',
  },
  isAdmin: false,
  leaveRequest: { successorId: null, warning: 'Tu ne verras plus ses trajets.' },
  successors: [],
};
const EXPIRED_CONTENT: GroupContent = {
  ...VALID_CONTENT,
  invitation: { isValid: false, hint: 'Demande un nouveau code à Léa.' },
};
/** The group seen by Léa, its only admin: she can remove the others and must name her successor. */
const ADMIN_CONTENT: GroupContent = {
  ...VALID_CONTENT,
  members: [
    { id: LEA_ID, name: 'Toi', initial: 'L', isAdmin: true, canRemove: false },
    { id: PAUL_ID, name: 'Paul', initial: 'P', isAdmin: false, canRemove: true },
    { id: SAM_ID, name: 'Sam', initial: 'S', isAdmin: false, canRemove: true },
  ],
  isAdmin: true,
  leaveRequest: null,
  successors: [
    {
      id: PAUL_ID,
      name: 'Paul',
      initial: 'P',
      request: { successorId: PAUL_ID, warning: 'Paul deviendra admin.' },
    },
    {
      id: SAM_ID,
      name: 'Sam',
      initial: 'S',
      request: { successorId: SAM_ID, warning: 'Sam deviendra admin.' },
    },
  ],
};

const aViewModel = (overrides: Partial<GroupViewProps> = {}): GroupViewProps => ({
  title: 'Les Lève-tôt',
  subtitle: '2 membres',
  groups: [],
  state: { status: ScreenStatus.READY, data: VALID_CONTENT },
  actionError: null,
  memberError: null,
  leaveError: null,
  reportError: null,
  isRenewing: false,
  isChoosingSuccessor: false,
  isLeaving: false,
  removingMemberId: null,
  isRefreshing: false,
  onAskLeave: jest.fn(),
  onAskRemove: jest.fn(),
  onReport: jest.fn(),
  onCancelLeave: jest.fn(),
  onChooseSuccessor: jest.fn(),
  onLeave: jest.fn(),
  onRemoveMember: jest.fn(),
  onRefresh: jest.fn(),
  onSelectGroup: jest.fn(),
  onShare: jest.fn(),
  onRenew: jest.fn(),
  onOpenOtherGroup: jest.fn(),
  onReplace: jest.fn(),
  onOpenAccount: jest.fn(),
  ...overrides,
});

const aReadyState = (data: GroupContent): GroupViewProps['state'] => ({
  status: ScreenStatus.READY,
  data,
});

describe('GroupView', () => {
  it('shows placeholders while the group loads, and still leads to the account', async () => {
    const viewModel = aViewModel({ subtitle: null, state: { status: ScreenStatus.LOADING } });
    await render(<GroupView {...viewModel} />);

    expect(screen.getByTestId('group.screen')).toBeTruthy();
    expect(screen.getByTestId('group.invitation_skeleton')).toBeTruthy();
    expect(screen.getByTestId('group.members_skeleton')).toBeTruthy();
    expect(screen.queryByTestId('group.subtitle')).toBeNull();
    expect(screen.queryByTestId('group.list')).toBeNull();
    await fireEvent.press(screen.getByTestId('group.my_account_button'));

    expect(viewModel.onOpenAccount).toHaveBeenCalled();
  });

  it('leads to joining or creating another group', async () => {
    const viewModel = aViewModel();
    await render(<GroupView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('group.other_group_button'));

    expect(viewModel.onOpenOtherGroup).toHaveBeenCalledTimes(1);
  });

  it('shows the group, its members and which one administers it', async () => {
    await render(<GroupView {...aViewModel()} />);

    expect(screen.getByTestId('group.title')).toHaveTextContent('Les Lève-tôt');
    expect(screen.getByTestId('group.subtitle')).toHaveTextContent('2 membres');
    expect(screen.getByTestId('group.member_lea')).toHaveTextContent(/Admin/);
    expect(screen.getByTestId('group.member_lea').props.accessibilityLabel).toBe('Léa, Admin');
    expect(screen.getByTestId('group.member_sam')).not.toHaveTextContent(/Admin/);
    expect(screen.getByTestId('group.member_sam').props.accessibilityLabel).toBe('Toi');
  });

  it('lets a member share the code, not replace it', async () => {
    const viewModel = aViewModel();
    await render(<GroupView {...viewModel} />);

    expect(screen.getByTestId('group.code')).toHaveTextContent('ABCD-2345');
    expect(screen.queryByTestId('group.replace_button')).toBeNull();
    await fireEvent.press(screen.getByTestId('group.share_button'));

    expect(viewModel.onShare).toHaveBeenCalled();
  });

  it('lets the admin ask to replace a code that still works', async () => {
    const viewModel = aViewModel({ state: aReadyState({ ...VALID_CONTENT, isAdmin: true }) });
    await render(<GroupView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('group.replace_button'));

    expect(viewModel.onReplace).toHaveBeenCalled();
    expect(viewModel.onRenew).not.toHaveBeenCalled();
  });

  it('holds back the code about to be replaced', async () => {
    const viewModel = aViewModel({
      isRenewing: true,
      state: aReadyState({ ...VALID_CONTENT, isAdmin: true }),
    });
    await render(<GroupView {...viewModel} />);

    expect(screen.getByTestId('group.replace_button.spinner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('group.share_button'));

    expect(viewModel.onShare).not.toHaveBeenCalled();
  });

  it('tells a member whom to ask once the code has expired', async () => {
    await render(<GroupView {...aViewModel({ state: aReadyState(EXPIRED_CONTENT) })} />);

    expect(screen.getByTestId('group.invitation')).toHaveTextContent(
      /Demande un nouveau code à Léa\./,
    );
    expect(screen.queryByTestId('group.code')).toBeNull();
    expect(screen.queryByTestId('group.share_button')).toBeNull();
    expect(screen.queryByTestId('group.renew_button')).toBeNull();
  });

  it('lets the admin create a code at once when none works', async () => {
    const viewModel = aViewModel({ state: aReadyState({ ...EXPIRED_CONTENT, isAdmin: true }) });
    await render(<GroupView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('group.renew_button'));

    expect(viewModel.onRenew).toHaveBeenCalled();
    expect(viewModel.onReplace).not.toHaveBeenCalled();
  });

  it('switches between the groups of someone who has several', async () => {
    const viewModel = aViewModel({
      groups: [
        { id: 'group-1', name: 'Les Lève-tôt', isSelected: true },
        { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
      ],
    });
    await render(<GroupView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('group.group_group-2'));

    expect(viewModel.onSelectGroup).toHaveBeenCalledWith('group-2');
  });

  it('explains why the code could not be created', async () => {
    await render(<GroupView {...aViewModel({ actionError: 'Pas de réseau.' })} />);

    expect(screen.getByTestId('group.action_error_banner')).toHaveTextContent('Pas de réseau.');
  });

  it('shows the error card with its retry when the group cannot load', async () => {
    const retry = jest.fn();
    const state: GroupViewProps['state'] = {
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.UNEXPECTED },
      cache: null,
      retry,
    };
    await render(<GroupView {...aViewModel({ state })} />);

    expect(screen.getByTestId('group.error_banner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('group.retry_button'));

    expect(retry).toHaveBeenCalled();
  });

  it('keeps the last known group under a banner when offline', async () => {
    const state: GroupViewProps['state'] = {
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.OFFLINE },
      cache: { data: VALID_CONTENT, cachedAt: new Date('2026-12-18T07:00:00Z') },
      retry: jest.fn(),
    };
    await render(<GroupView {...aViewModel({ state })} />);

    expect(screen.getByTestId('group.cache_banner')).toBeTruthy();
    expect(screen.getByTestId('group.member_lea')).toBeTruthy();
  });

  it('lets the admin ask to remove a member, not themselves', async () => {
    const viewModel = aViewModel({ state: aReadyState(ADMIN_CONTENT) });
    await render(<GroupView {...viewModel} />);

    expect(screen.queryByTestId('group.remove_lea_button')).toBeNull();
    await fireEvent.press(screen.getByTestId('group.remove_paul_button'));

    expect(viewModel.onAskRemove).toHaveBeenCalledWith(ADMIN_CONTENT.members[1]);
    expect(viewModel.onRemoveMember).not.toHaveBeenCalled();
  });

  it('lets a member remove nobody', async () => {
    await render(<GroupView {...aViewModel()} />);

    expect(screen.queryByTestId('group.remove_lea_button')).toBeNull();
    expect(screen.queryByTestId('group.remove_sam_button')).toBeNull();
  });

  it('removes one member at a time', async () => {
    const viewModel = aViewModel({
      removingMemberId: PAUL_ID,
      state: aReadyState(ADMIN_CONTENT),
    });
    await render(<GroupView {...viewModel} />);

    expect(screen.getByTestId('group.remove_paul_button.spinner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('group.remove_sam_button'));

    expect(viewModel.onAskRemove).not.toHaveBeenCalled();
  });

  it('explains why a member could not be removed', async () => {
    const viewModel = aViewModel({
      memberError: 'Un trajet est à venir.',
      state: aReadyState(ADMIN_CONTENT),
    });
    await render(<GroupView {...viewModel} />);

    expect(screen.getByTestId('group.member_error_banner')).toHaveTextContent(
      'Un trajet est à venir.',
    );
  });

  it('asks a member to confirm before leaving', async () => {
    const viewModel = aViewModel();
    await render(<GroupView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('group.leave_button'));

    expect(viewModel.onAskLeave).toHaveBeenCalledWith(VALID_CONTENT.leaveRequest);
    expect(viewModel.onChooseSuccessor).not.toHaveBeenCalled();
  });

  it('has the only admin choose a successor first', async () => {
    const viewModel = aViewModel({ state: aReadyState(ADMIN_CONTENT) });
    await render(<GroupView {...viewModel} />);

    expect(screen.queryByTestId('group.successors')).toBeNull();
    await fireEvent.press(screen.getByTestId('group.leave_button'));

    expect(viewModel.onChooseSuccessor).toHaveBeenCalled();
    expect(viewModel.onAskLeave).not.toHaveBeenCalled();
  });

  it('asks to confirm the chosen successor, or lets the admin stay', async () => {
    const viewModel = aViewModel({
      isChoosingSuccessor: true,
      state: aReadyState(ADMIN_CONTENT),
    });
    await render(<GroupView {...viewModel} />);

    expect(screen.queryByTestId('group.leave_button')).toBeNull();
    await fireEvent.press(screen.getByTestId('group.successor_sam_item'));
    await fireEvent.press(screen.getByTestId('group.leave_cancel_button'));

    expect(viewModel.onAskLeave).toHaveBeenCalledWith(ADMIN_CONTENT.successors[1]?.request);
    expect(viewModel.onCancelLeave).toHaveBeenCalledTimes(1);
  });

  it('spins while leaving', async () => {
    await render(<GroupView {...aViewModel({ isLeaving: true })} />);

    expect(screen.getByTestId('group.leave_button.spinner')).toBeTruthy();
  });

  it('explains why the user could not leave', async () => {
    await render(<GroupView {...aViewModel({ leaveError: 'Ton solde n’est pas à zéro.' })} />);

    expect(screen.getByTestId('group.leave_error_banner')).toHaveTextContent(
      'Ton solde n’est pas à zéro.',
    );
  });

  it('reports a problem', async () => {
    const viewModel = aViewModel();
    await render(<GroupView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('group.report_button'));

    expect(viewModel.onReport).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('group.report_error_banner')).toBeNull();
  });

  it('gives the address to write to when no message opened', async () => {
    await render(<GroupView {...aViewModel({ reportError: 'Écris à l’adresse de l’app.' })} />);

    expect(screen.getByTestId('group.report_error_banner')).toHaveTextContent(
      'Écris à l’adresse de l’app.',
    );
  });

  it('loads the group again on a pull-to-refresh', async () => {
    const viewModel = aViewModel();
    await render(<GroupView {...viewModel} />);

    // The test renderer leaves the refresh control out of the tree: pull it from the scroll view.
    const refreshControl: unknown = screen.getByTestId('group.scroll').props.refreshControl;
    if (!isValidElement<RefreshControlProps>(refreshControl)) {
      throw new Error('The scroll view has no refresh control');
    }
    await act(async () => {
      refreshControl.props.onRefresh?.();
    });

    expect(viewModel.onRefresh).toHaveBeenCalled();
  });
});
