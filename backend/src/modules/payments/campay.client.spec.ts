import { ConfigService } from '@nestjs/config';
import { CampayClient, PaymentNotStartedError } from './campay.client';
import type { Environment } from '../../config/environment';

describe('CamPay initiation failures', () => {
  const fetchMock = jest.fn();
  const originalFetch = global.fetch;
  beforeEach(() => { fetchMock.mockReset(); global.fetch = fetchMock; });
  afterAll(() => { global.fetch = originalFetch; });
  function client(permanent = true) {
    return new CampayClient(new ConfigService({
      CAMPAY_BASE_URL: 'https://demo.campay.net',
      CAMPAY_PERMANENT_ACCESS_TOKEN: permanent ? 'test-token' : '',
      CAMPAY_APP_USERNAME: 'test-user', CAMPAY_APP_PASSWORD: 'test-password',
    }) as ConfigService<Environment, true>);
  }
  it('does not call collect when token acquisition fails', async () => {
    fetchMock.mockResolvedValue({ok:false,status:400,json:async()=>({message:'Request rejected'})});
    await expect(client(false).collect('attempt',20,'237670123456')).rejects.toThrow(PaymentNotStartedError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain('/api/token/');
  });
  it('distinguishes a rejected permanent token from a lost collection response', async () => {
    fetchMock.mockResolvedValueOnce({ok:false,status:401});
    await expect(client().collect('attempt',20,'237670123456')).rejects.toThrow(PaymentNotStartedError);
    fetchMock.mockRejectedValueOnce(new Error('Network timeout'));
    try { await client().collect('attempt',20,'237670123456'); throw new Error('Expected failure'); }
    catch(error) { expect(error).not.toBeInstanceOf(PaymentNotStartedError); }
  });
  it('preserves provider confirmation instructions', async () => {
    fetchMock.mockResolvedValue({ok:true,status:200,json:async()=>({reference:'saved-reference',ussd_code:'#150*50#'})});
    await expect(client().collect('attempt',20,'237690123456')).resolves.toEqual({reference:'saved-reference',ussd_code:'#150*50#'});
    const payload=JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.from).toBe('237690123456');
    expect(payload.external_reference).toBe('attempt');
  });
  it('identifies the demo-only test number restriction', async () => {
    fetchMock.mockResolvedValue({ok:false,status:400,json:async()=>({message:'This is a demo system. Only test numbers allowed'})});
    await expect(client().collect('attempt',20,'237670123456')).rejects.toThrow('test_number_required');
  });
  it('reports an explicit request rejection without treating it as a lost response', async () => {
    fetchMock.mockResolvedValue({ok:false,status:400,json:async()=>({message:'Request rejected'})});
    await expect(client().collect('attempt',20,'237670123456')).rejects.toThrow('provider_rejected');
  });
});
