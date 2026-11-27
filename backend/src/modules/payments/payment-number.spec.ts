import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StartPayment } from './payment.controller';

describe('Payment number input', () => {
  it.each(['670123456','237670123456','+237670123456'])('accepts %s and keeps the nine-digit local number', async phone => {
    const input=plainToInstance(StartPayment,{phone,method:'MTN',idempotencyKey:'0adce18a-1f5b-49ba-adcf-32aed0be59dd'});
    expect(await validate(input)).toHaveLength(0);
    expect(input.phone).toBe('670123456');
  });
  it('rejects incomplete and foreign numbers', async () => {
    for(const phone of ['67012345','+12025550123']) {
      const input=plainToInstance(StartPayment,{phone,method:'MTN',idempotencyKey:'0adce18a-1f5b-49ba-adcf-32aed0be59dd'});
      expect((await validate(input)).some(error=>error.property==='phone')).toBe(true);
    }
  });
});
