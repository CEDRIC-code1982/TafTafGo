import { getInitial } from '@/components/Avatar';

describe('getInitial', () => {
  it('takes the first letter in upper case, accents included', () => {
    expect(getInitial('sam')).toBe('S');
    expect(getInitial('élodie')).toBe('É');
  });

  it('keeps an emoji whole', () => {
    expect(getInitial('🚗 Paul')).toBe('🚗');
  });

  it('falls back to a question mark without a name', () => {
    expect(getInitial(null)).toBe('?');
    expect(getInitial('')).toBe('?');
  });
});
