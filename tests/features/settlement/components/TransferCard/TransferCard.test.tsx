import { fireEvent, render, screen } from '@testing-library/react-native';

import { ButtonVariant } from '@/components/Button';
import { TransferCard } from '@/features/settlement/components/TransferCard';
import {
  TransferTone,
  type TransferActionItem,
  type TransferItem,
} from '@/features/settlement/types';
import { PaymentAction } from '@/state';
import { toTransferId } from '@taftafgo/domain/types';

const CONFIRM: TransferActionItem = {
  action: PaymentAction.CONFIRM,
  label: 'J’ai bien reçu',
  variant: ButtonVariant.PRIMARY,
  isLoading: false,
  isDisabled: false,
};
const REFUSE: TransferActionItem = {
  ...CONFIRM,
  action: PaymentAction.REFUSE,
  label: 'Je n’ai rien reçu',
  variant: ButtonVariant.DANGER,
};
const TRANSFER: TransferItem = {
  id: toTransferId('transfer-1')._unsafeUnwrap(),
  debtor: { name: 'Léa', isMe: false },
  creditor: { name: 'Toi', isMe: true },
  amount: '8,01 €',
  accessibilityLabel: 'Léa doit 8,01 € à toi',
  status: 'Léa dit avoir payé',
  tone: TransferTone.DUE,
  hint: 'Vérifie ton compte.',
  isToCloseAlone: false,
  error: null,
  actions: [CONFIRM, REFUSE],
};

describe('TransferCard', () => {
  it('gives the answer of the button pressed', async () => {
    const onAnswer = jest.fn();
    await render(<TransferCard onAnswer={onAnswer} scope="balances" transfer={TRANSFER} />);

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.refuse_button'));

    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith(PaymentAction.REFUSE);
  });

  it('blocks the other answer while one is being saved', async () => {
    const onAnswer = jest.fn();
    const actions = [
      { ...CONFIRM, isLoading: true },
      { ...REFUSE, isDisabled: true },
    ];
    const transfer = { ...TRANSFER, actions };
    await render(<TransferCard onAnswer={onAnswer} scope="balances" transfer={transfer} />);

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.confirm_button'));
    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.refuse_button'));

    expect(screen.getByTestId('balances.transfer_transfer-1.refuse_button')).toBeDisabled();
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('explains why the answer was not saved', async () => {
    const transfer = { ...TRANSFER, error: 'Pas de connexion.' };
    await render(<TransferCard onAnswer={jest.fn()} scope="balances" transfer={transfer} />);

    expect(screen.getByTestId('balances.transfer_transfer-1.error_banner')).toHaveTextContent(
      'Pas de connexion.',
    );
  });

  it('leaves nothing to press once confirmed', async () => {
    const transfer: TransferItem = {
      ...TRANSFER,
      status: 'Confirmé',
      tone: TransferTone.CONFIRMED,
      hint: null,
      actions: [],
    };
    await render(<TransferCard onAnswer={jest.fn()} scope="balances" transfer={transfer} />);

    expect(screen.getByTestId('balances.transfer_transfer-1.status')).toHaveTextContent('Confirmé');
    expect(screen.queryByTestId('balances.transfer_transfer-1.confirm_button')).toBeNull();
    expect(screen.queryByTestId('balances.transfer_transfer-1.error_banner')).toBeNull();
  });

  it('is only read where nothing can be answered', async () => {
    const transfer: TransferItem = { ...TRANSFER, hint: null, actions: [] };
    await render(<TransferCard scope="past_months" transfer={transfer} />);

    expect(screen.getByTestId('past_months.transfer_transfer-1.status')).toHaveTextContent(
      'Léa dit avoir payé',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
