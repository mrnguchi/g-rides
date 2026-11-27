// Isolated database fixtures; no gateway calls, device pushes or real-user mutations.
require('dotenv').config({ quiet: true });
if (process.env.NODE_ENV === 'production') throw new Error('Development check only.');
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { ConfigService } = require('@nestjs/config');
const { PrismaService } = require('../dist/database/prisma.service');
const { RentalService } = require('../dist/modules/rentals/rental.service');
const { ListingService } = require('../dist/modules/rentals/listing.service');
const { HandoverService } = require('../dist/modules/rentals/handover.service');
const { RentalChatController } = require('../dist/modules/rentals/rental-chat.controller');

async function main() {
  const db = new PrismaService(new ConfigService(process.env));
  const rentalService = new RentalService(db, new ListingService(db), new ConfigService({ ...process.env, RENTAL_RESPONSE_HOURS: 24, RENTAL_PAYMENT_MINUTES: 60 }));
  const service = new HandoverService(db, rentalService);
  const chat = new RentalChatController(db, rentalService, { consume: async () => {} });
  const availability = async () => (await db.$queryRaw`SELECT rental_availability(${listing}::uuid) AS state`)[0].state;
  const owner = randomUUID(), renter = randomUUID(), listing = randomUUID();
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  await db.$connect();
  try {
    for (const [i, id] of [owner, renter].entries()) await db.$executeRaw`INSERT INTO users(id,full_name,email,phone,status,email_verified_at) VALUES(${id}::uuid,'Handover test',${id+'@example.invalid'},${'+1999'+String(Date.now()+i).slice(-7)},'active',now())`;
    await db.$executeRaw`INSERT INTO rental_listings(id,owner_id,title,daily_rate,deposit,pickup_address,latitude,longitude,status) VALUES(${listing}::uuid,${owner}::uuid,'Fixture car',100,10,'Fixture pickup',4,9,'published')`;
    await db.$executeRaw`INSERT INTO user_roles(user_id,role,status,granted_at) VALUES(${owner}::uuid,'owner','active',now())`;
    assert.equal(await availability(), 'available');
    for (let i=0; i<ids.length; i++) {
      const id = ids[i];
      // Separate booked periods keep the reservation exclusion constraint meaningful.
      const start = new Date(Date.now() - (10-i*3)*86400000), end = new Date(+start+86400000);
      await db.$executeRaw`INSERT INTO rental_requests(id,listing_id,owner_id,renter_id,idempotency_key,request_hash,starts_at,ends_at,days,driving_option,fulfillment,handover_address,latitude,longitude,listing_snapshot,daily_rate,rental_amount,deposit,chauffeur_amount,delivery_amount,total,status,response_deadline)
        VALUES(${id}::uuid,${listing}::uuid,${owner}::uuid,${renter}::uuid,${id}::uuid,'fixture',${start},${end},1,'selfDrive','pickup','Fixture pickup',4,9,'{"title":"Fixture car"}'::jsonb,100,100,10,0,0,110,'confirmed',${start})`;
      await db.$executeRaw`INSERT INTO payment_obligations(user_id,booking_reference,amount,currency,state,rental_request_id) VALUES(${renter}::uuid,${id},110,'XAF',${i === 2 ? 'due' : 'paid'},${id}::uuid)`;
    }
    await assert.rejects(() => service.confirm(randomUUID(),ids[0],'handover'));
    await assert.rejects(() => service.confirm(owner,ids[2],'handover'));
    await assert.rejects(() => service.confirm(renter,ids[0],'return'));
    await Promise.all([service.confirm(owner,ids[0],'handover'),service.confirm(renter,ids[0],'handover')]);
    let rental = await rentalService.get(owner,ids[0]);
    assert.equal(rental.lifecycle.phase,'active');
    assert.equal(await availability(), 'rented'); // Still out despite the scheduled end being in the past.
    const futureInput = { listingId: listing, idempotencyKey: randomUUID(), startsAt: new Date(Date.now()+30*86400000).toISOString(), endsAt: new Date(Date.now()+31*86400000).toISOString(), drivingOption: 'chauffeur', fulfillment: 'pickup' };
    await assert.rejects(() => rentalService.submit(renter,futureInput), /active request or reservation/);
    await assert.rejects(() => service.confirm(owner,ids[1],'handover'));
    const ownerRequest = { principal: { userId: owner } }, renterRequest = { principal: { userId: renter } };
    const input = { clientId: randomUUID(), text: 'Meet at the booked pickup location.' };
    const sent = await Promise.all([chat.send(ownerRequest,ids[0],input),chat.send(ownerRequest,ids[0],input)]);
    assert.equal(sent[0].id, sent[1].id);
    const history = await chat.list(renterRequest,ids[0],{});
    assert.equal(history.length, 1); assert.equal(history[0].senderId, owner);
    assert.equal((await chat.list(renterRequest,ids[1],{})).length, 0);
    await assert.rejects(() => chat.list({ principal: { userId: randomUUID() } },ids[0],{}));
    await assert.rejects(() => chat.send({ principal: { userId: randomUUID() } },ids[0],input));
    await assert.rejects(() => chat.send(ownerRequest,ids[0],{clientId:randomUUID(),text:'   '}));
    const started = JSON.stringify(rental.lifecycle);
    await service.confirm(owner,ids[0],'handover');
    assert.equal(JSON.stringify((await rentalService.get(owner,ids[0])).lifecycle),started);
    await Promise.all([service.confirm(owner,ids[0],'return'),service.confirm(renter,ids[0],'return'),service.confirm(renter,ids[0],'return')]);
    rental = await rentalService.get(renter,ids[0]);
    assert.equal(rental.lifecycle.phase,'completed');
    assert.equal(await availability(), 'available');
    const [released] = await db.$queryRaw`SELECT reservation_released FROM rental_requests WHERE id=${ids[0]}::uuid`;
    assert.equal(released.reservation_released,true);
    await db.$executeRaw`UPDATE rental_listings SET chauffeur_daily_fee=0 WHERE id=${listing}::uuid`;
    const future = await rentalService.submit(renter,futureInput);
    ids.push(future.id);
    await rentalService.decide(owner,future.id,'accept');
    assert.equal(await availability(), 'available'); // A future booking does not mark the car rented today.
    // A paid reservation occupies its current dates before handover and releases after cancellation.
    await db.$executeRaw`UPDATE rental_requests SET starts_at=now()-interval '1 hour',ends_at=now()+interval '1 day' WHERE id=${ids[2]}::uuid`;
    assert.equal(await availability(), 'reserved');
    await db.$executeRaw`UPDATE rental_requests SET status='canceled' WHERE id=${ids[2]}::uuid`;
    assert.equal(await availability(), 'available');
    assert.equal(rental.lifecycle.receipt.totalPaid,110);
    assert.equal(rental.lifecycle.receipt.depositStatus,'Refund not confirmed');
    const receipt = JSON.stringify(rental.lifecycle.receipt);
    await service.confirm(owner,ids[0],'return');
    assert.equal(JSON.stringify((await rentalService.get(owner,ids[0])).lifecycle.receipt),receipt);
    const [notices] = await db.$queryRaw`SELECT count(*)::int AS n FROM app_notifications WHERE resource_id=${ids[0]}::uuid`;
    assert.equal(notices.n,6); // one prompt + two milestone notices for each stage
    await Promise.all([service.confirm(owner,ids[1],'handover'),service.confirm(renter,ids[1],'handover')]);
    await assert.rejects(() => service.confirm(renter,ids[1],'report','Fixture problem description'));
    await service.confirm(renter,ids[1],'return');
    await service.confirm(owner,ids[1],'report','Fixture problem description');
    await assert.rejects(() => service.confirm(owner,ids[1],'return'));
    assert.equal((await rentalService.get(owner,ids[1])).lifecycle.phase,'disputed');
    assert.equal(await availability(), 'rented');
    console.log('Passed: lifecycle, availability, overdue handover protection, reservation release, participant-only chat, idempotent messages and rental isolation.');
  } finally {
    for (const id of ids) {
      await db.$executeRaw`DELETE FROM notification_outbox WHERE notification_id IN (SELECT id FROM app_notifications WHERE resource_id=${id}::uuid)`;
      await db.$executeRaw`DELETE FROM app_notifications WHERE resource_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM rental_handovers WHERE rental_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM payment_obligations WHERE rental_request_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM rental_requests WHERE id=${id}::uuid`;
    }
    await db.$executeRaw`DELETE FROM rental_listings WHERE id=${listing}::uuid`;
    for (const id of [owner,renter]) {
      await db.$executeRaw`DELETE FROM user_roles WHERE user_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM users WHERE id=${id}::uuid`;
    }
    await db.$disconnect();
  }
}
main().catch(error => { console.error(error); process.exitCode=1; });
