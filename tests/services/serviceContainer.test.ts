import { createServiceContainer } from '@/services/serviceContainer';

describe('createServiceContainer', () => {
  it('exposes the domain services to the state layer', () => {
    const services = createServiceContainer();

    expect(services.tripService.splitCost).toEqual(expect.any(Function));
  });
});
