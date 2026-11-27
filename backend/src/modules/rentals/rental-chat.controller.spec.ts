import { ForbiddenException } from '@nestjs/common';
import { RentalChatController } from './rental-chat.controller';
import { RentalConversationsController } from './rental-conversations.controller';
import type { PrismaService } from '../../database/prisma.service';
import type { RentalService } from './rental.service';
import type { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import type { AuthRequest } from '../auth/guards/auth.guard';

const req = { principal: { userId: 'participant-id' } } as AuthRequest;
describe('Persisted rental conversations', () => {
  const query = jest.fn();
  const get = jest.fn();
  const consume = jest.fn();
  const db = { $queryRaw: query } as unknown as PrismaService;
  const rentals = { get } as unknown as RentalService;
  const rate = { consume } as unknown as AuthRateLimitService;
  beforeEach(() => { jest.resetAllMocks(); consume.mockResolvedValue(undefined); });

  it('checks booking membership before reading or sending messages', async () => {
    get.mockRejectedValue(new ForbiddenException());
    const controller = new RentalChatController(db, rentals, rate);
    await expect(controller.list(req,'another-booking',{})).rejects.toThrow(ForbiddenException);
    await expect(controller.send(req,'another-booking',{clientId:'message-key',text:'Hello'})).rejects.toThrow(ForbiddenException);
    expect(query).not.toHaveBeenCalled();
  });

  it('returns saved messages rather than constructing local message records', async () => {
    get.mockResolvedValue({id:'booking'});
    const saved = {id:'saved-message',senderId:'participant-id',text:'Hello',sentAt:'2026-11-27T10:00:00Z'};
    query.mockResolvedValue([saved]);
    const controller = new RentalChatController(db,rentals,rate);
    await expect(controller.send(req,'booking',{clientId:'retry-key',text:'Hello'})).resolves.toEqual(saved);
    expect(get).toHaveBeenCalledWith('participant-id','booking');
    const [sql,...parameters] = query.mock.calls[0];
    expect(sql.join('')).toContain('ON CONFLICT(rental_id,sender_id,client_id)');
    expect(parameters).toContain('retry-key');
  });

  it('scopes the inbox to the authenticated owner or renter and excludes empty threads', async () => {
    query.mockResolvedValue([]);
    const controller = new RentalConversationsController(db,rate);
    await expect(controller.list(req,{offset:0})).resolves.toEqual([]);
    const [sql,...parameters] = query.mock.calls[0];
    const statement = sql.join('?');
    expect(statement).toContain('JOIN LATERAL');
    expect(statement).toContain('WHERE rental_id=r.id');
    expect(statement).toContain('WHERE r.owner_id=?::uuid OR r.renter_id=?::uuid');
    expect(parameters).toEqual(['participant-id','participant-id',0]);
  });
});
