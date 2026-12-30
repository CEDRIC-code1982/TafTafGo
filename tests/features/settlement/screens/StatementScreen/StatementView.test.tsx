import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { StatementView } from '@/features/settlement/screens/StatementScreen/StatementView';
import { FR } from '@/locales';

type StatementViewProps = ComponentProps<typeof StatementView>;

const createProps = (overrides: Partial<StatementViewProps> = {}): StatementViewProps => ({
  title: 'Relevé de novembre',
  employeeName: '',
  employerName: '',
  maxLength: 100,
  error: null,
  isCreating: false,
  onChangeEmployeeName: jest.fn(),
  onChangeEmployerName: jest.fn(),
  onSubmit: jest.fn(),
  onClose: jest.fn(),
  ...overrides,
});

describe('StatementView', () => {
  it('names the month and says what becomes of the names and of the document', async () => {
    await render(<StatementView {...createProps()} />);

    expect(screen.getByTestId('statement.screen')).toBeTruthy();
    expect(screen.getByText('Relevé de novembre')).toBeTruthy();
    expect(screen.getByTestId('statement.names_note')).toHaveTextContent(FR.statement.namesHelp);
    expect(screen.getByTestId('statement.hand_over_note')).toHaveTextContent(FR.statement.handOver);
    expect(screen.queryByTestId('statement.error_banner')).toBeNull();
  });

  it('hands each typed name over', async () => {
    const props = createProps({ employeeName: 'Alix', employerName: 'Atelier' });
    await render(<StatementView {...props} />);

    expect(screen.getByTestId('statement.employee_input')).toHaveProp('value', 'Alix');
    expect(screen.getByTestId('statement.employer_input')).toHaveProp('value', 'Atelier');
    expect(screen.getByTestId('statement.employee_input')).toHaveProp('maxLength', 100);
    expect(screen.getByTestId('statement.employer_input')).toHaveProp('maxLength', 100);
    await fireEvent.changeText(screen.getByTestId('statement.employee_input'), 'Alix Martin');
    await fireEvent.changeText(screen.getByTestId('statement.employer_input'), 'Atelier des Lilas');

    expect(props.onChangeEmployeeName).toHaveBeenCalledWith('Alix Martin');
    expect(props.onChangeEmployerName).toHaveBeenCalledWith('Atelier des Lilas');
  });

  it('creates the statement, from the button or from the keyboard, and closes', async () => {
    const props = createProps();
    await render(<StatementView {...props} />);

    await fireEvent.press(screen.getByTestId('statement.submit_button'));
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
    await fireEvent(screen.getByTestId('statement.employer_input'), 'submitEditing');
    expect(props.onSubmit).toHaveBeenCalledTimes(2);
    await fireEvent.press(screen.getByTestId('statement.close_button'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('shows what is wrong under the field concerned', async () => {
    const { rerender } = await render(
      <StatementView {...createProps({ employeeError: FR.statement.employeeRequired })} />,
    );
    expect(screen.getByTestId('statement.employee_error')).toHaveTextContent(
      FR.statement.employeeRequired,
    );
    expect(screen.queryByTestId('statement.employer_error')).toBeNull();

    await rerender(
      <StatementView {...createProps({ employerError: FR.statement.employerRequired })} />,
    );
    expect(screen.queryByTestId('statement.employee_error')).toBeNull();
    expect(screen.getByTestId('statement.employer_error')).toHaveTextContent(
      FR.statement.employerRequired,
    );
  });

  it('says why the statement was not created', async () => {
    await render(<StatementView {...createProps({ error: FR.statement.offline })} />);

    expect(screen.getByTestId('statement.error_banner')).toHaveTextContent(FR.statement.offline);
  });

  it('takes neither a second tap nor a new name while the statement is created', async () => {
    const props = createProps({ isCreating: true });
    await render(<StatementView {...props} />);

    await fireEvent.press(screen.getByTestId('statement.submit_button'));

    expect(props.onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('statement.employee_input')).toHaveProp('editable', false);
    expect(screen.getByTestId('statement.employer_input')).toHaveProp('editable', false);
  });
});
