import { fireEvent, render, screen } from '@testing-library/react-native';

import { FormHeader } from '@/features/today/components/FormHeader';

describe('FormHeader', () => {
  it('shows the title under the day it is about', async () => {
    await render(
      <FormHeader onClose={jest.fn()} overline="Vendredi" scope="form" title="Qui est monté ?" />,
    );

    expect(screen.getByTestId('form.overline')).toHaveTextContent('Vendredi');
    expect(screen.getByTestId('form.title')).toHaveTextContent('Qui est monté ?');
  });

  it('leaves the line above the title out when there is nothing to say', async () => {
    await render(<FormHeader onClose={jest.fn()} scope="form" title="Je conduis" />);

    expect(screen.queryByTestId('form.overline')).toBeNull();
  });

  it('closes the form', async () => {
    const onClose = jest.fn();
    await render(<FormHeader onClose={onClose} scope="form" title="Je conduis" />);

    await fireEvent.press(screen.getByTestId('form.close_button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
