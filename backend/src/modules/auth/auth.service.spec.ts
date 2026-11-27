import { AuthService } from './auth.service';

describe('Verified renter access', () => {
  function setup() {
    const user = {
      id: 'account-id',
      full_name: 'Test owner',
      email: 'test@example.com',
      phone: null,
      email_verified_at: null,
      phone_verified_at: null,
      status: 'pending_verification',
      registration_expires_at: new Date(Date.now() + 60000),
    };
    const roles: { role: string; status: string; granted_at?: Date | null }[] =
      [{ role: 'owner', status: 'pending' }];
    const tx = {
      users: {
        create: jest.fn().mockResolvedValue(user),
        findUnique: jest.fn().mockResolvedValue(user),
        update: jest
          .fn()
          .mockResolvedValue({
            ...user,
            status: 'active',
            email_verified_at: new Date(),
          }),
      },
      user_roles: {
        upsert: jest.fn(async ({ create }) => {
          if (!roles.some((row) => row.role === create.role))
            roles.push(create);
        }),
        updateMany: jest.fn(async ({ where, data }) => {
          roles
            .filter(
              (row) => row.role === where.role && row.status === where.status,
            )
            .forEach((row) => Object.assign(row, data));
        }),
        findMany: jest.fn(async () => roles),
      },
      verification_challenges: { updateMany: jest.fn() },
    };
    const repo = {
      transaction: async (work: (client: typeof tx) => unknown) => work(tx),
      lockUser: jest.fn(),
    };
    const verification = {
      issue: jest.fn(),
      consume: jest.fn().mockResolvedValue({ channel: 'email' }),
    };
    const sessions = {
      create: jest.fn().mockResolvedValue({ accessToken: 'test-token' }),
    };
    const service = new AuthService(
      repo as never,
      {
        hashPassword: jest.fn(),
        sign: jest.fn(),
        verify: jest.fn().mockResolvedValue({ sub: user.id }),
      } as never,
      { consume: jest.fn() } as never,
      verification as never,
      sessions as never,
      { assertAvailable: jest.fn() } as never,
    );
    return { service, roles, tx, verification, sessions };
  }

  it.each(['renter', 'owner', 'driver'] as const)(
    'registers %s with pending renter access until verification',
    async (role) => {
      const { service, tx } = setup();
      await service.register({
        fullName: 'Test user',
        email: 'test@example.com',
        password: 'test-password',
        role,
      });
      const created = tx.users.create.mock.calls[0][0].data.user_roles.create;
      expect(created).toEqual(
        role === 'renter'
          ? [{ role: 'renter' }]
          : [{ role: 'renter' }, { role }],
      );
      expect(tx.user_roles.upsert).not.toHaveBeenCalled();
    },
  );

  it('verifies a legacy owner-only signup without approving its owner workspace', async () => {
    const { service } = setup();
    const result = await service.verifySignup({
      registrationToken: 'token',
      challengeId: 'challenge',
      code: '123456',
    });
    expect(result.user.roles).toEqual(
      expect.arrayContaining([
        { role: 'owner', status: 'pending' },
        { role: 'renter', status: 'active' },
      ]),
    );
  });

  it('activates an existing pending renter membership without duplicating it', async () => {
    const { service, roles } = setup();
    roles.push({ role: 'renter', status: 'pending' });
    await service.verifySignup({
      registrationToken: 'token',
      challengeId: 'challenge',
      code: '123456',
    });
    expect(roles.filter((row) => row.role === 'renter')).toEqual([
      expect.objectContaining({
        status: 'active',
        granted_at: expect.any(Date),
      }),
    ]);
  });

  it('does not override a suspended renter membership', async () => {
    const { service, roles } = setup();
    roles.push({ role: 'renter', status: 'suspended' });
    const result = await service.verifySignup({
      registrationToken: 'token',
      challengeId: 'challenge',
      code: '123456',
    });
    expect(result.user.roles).toContainEqual({
      role: 'renter',
      status: 'suspended',
    });
  });

  it('grants no access when contact verification fails', async () => {
    const { service, tx, verification, sessions } = setup();
    verification.consume.mockResolvedValue(null);
    await expect(
      service.verifySignup({
        registrationToken: 'token',
        challengeId: 'challenge',
        code: '000000',
      }),
    ).rejects.toThrow('Invalid or expired');
    expect(tx.user_roles.upsert).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });
});
