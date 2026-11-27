import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto, ResetPasswordDto } from './auth.dto';

describe('password length validation', () => {
  const registration = {
    fullName: 'Test User',
    email: 'test@example.com',
    phone: '+237670123456',
    role: 'renter',
    channel: 'email',
  };
  const reset = {
    challengeId: '0adce18a-1f5b-49ba-adcf-32aed0be59dd',
    code: '123456',
  };

  it.each([8, 128])(
    'accepts %i characters for signup and reset',
    async (length) => {
      const password = 'a'.repeat(length);
      expect(
        await validate(
          plainToInstance(RegisterDto, { ...registration, password }),
        ),
      ).toHaveLength(0);
      expect(
        await validate(
          plainToInstance(ResetPasswordDto, {
            ...reset,
            newPassword: password,
          }),
        ),
      ).toHaveLength(0);
    },
  );

  it.each([0, 7, 129])(
    'rejects %i characters for signup and reset',
    async (length) => {
      const password = 'a'.repeat(length);
      expect(
        (
          await validate(
            plainToInstance(RegisterDto, { ...registration, password }),
          )
        ).some((error) => error.property === 'password'),
      ).toBe(true);
      expect(
        (
          await validate(
            plainToInstance(ResetPasswordDto, {
              ...reset,
              newPassword: password,
            }),
          )
        ).some((error) => error.property === 'newPassword'),
      ).toBe(true);
    },
  );

  it('does not trim or change the submitted password', () => {
    const password = ' secret ';
    expect(
      plainToInstance(RegisterDto, { ...registration, password }).password,
    ).toBe(password);
  });
});
