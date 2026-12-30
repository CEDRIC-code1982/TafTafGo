import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { DeleteAccountView } from '@/features/account/screens/DeleteAccountScreen/DeleteAccountView';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

type DeleteAccountViewProps = ComponentProps<typeof DeleteAccountView>;

const CONTENT = {
  groups: [{ id: 'group-1', name: 'Bureau', lines: [{ id: 'owed', text: 'Un remboursement' }] }],
};

const renderView = async (overrides: Partial<DeleteAccountViewProps> = {}) => {
  const props: DeleteAccountViewProps = {
    state: { status: ScreenStatus.READY, data: CONTENT },
    isDeleting: false,
    error: null,
    onAskDelete: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
  await render(<DeleteAccountView {...props} />);

  return props;
};

describe('DeleteAccountView', () => {
  it('offers no deletion while the summary loads', async () => {
    await renderView({ state: { status: ScreenStatus.LOADING } });

    expect(screen.getByTestId('delete_account.skeleton_group')).toBeTruthy();
    expect(screen.queryByTestId('delete_account.delete_button')).toBeNull();
  });

  it('shows each group and what becomes of the data', async () => {
    await renderView();

    expect(screen.getByTestId('delete_account.group_group-1.owed')).toBeTruthy();
    expect(screen.getByTestId('delete_account.note_erased')).toBeTruthy();
    expect(screen.getByTestId('delete_account.note_kept')).toBeTruthy();
    expect(screen.getByTestId('delete_account.note_backups')).toBeTruthy();
  });

  it('reminds to create the employer statement first, once the month is closed', async () => {
    await renderView();

    expect(
      screen.getByText(/relevé pour ton employeur, crée-le avant de partir.*attends sa clôture/),
    ).toBeTruthy();
  });

  it('can be deleted without a group', async () => {
    const props = await renderView({ state: { status: ScreenStatus.READY, data: { groups: [] } } });

    await fireEvent.press(screen.getByTestId('delete_account.delete_button'));

    expect(props.onAskDelete).toHaveBeenCalledTimes(1);
  });

  it('closes from both buttons', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('delete_account.keep_button'));
    await fireEvent.press(screen.getByTestId('delete_account.close_button'));

    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it('takes no second request while deleting', async () => {
    const props = await renderView({ isDeleting: true });

    await fireEvent.press(screen.getByTestId('delete_account.delete_button'));
    await fireEvent.press(screen.getByTestId('delete_account.keep_button'));

    expect(screen.getByTestId('delete_account.delete_button.spinner')).toBeTruthy();
    expect(props.onAskDelete).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('shows why the deletion failed', async () => {
    await renderView({ error: 'Pas de réseau' });

    expect(screen.getByTestId('delete_account.delete_error_banner')).toHaveTextContent(
      'Pas de réseau',
    );
  });

  it('offers to retry, and no deletion, when the summary cannot be read', async () => {
    const retry = jest.fn();
    await renderView({
      state: {
        status: ScreenStatus.ERROR,
        error: { code: DomainErrorCode.OFFLINE },
        cache: null,
        retry,
      },
    });

    await fireEvent.press(screen.getByTestId('delete_account.retry_button'));

    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('delete_account.delete_button')).toBeNull();
  });
});
