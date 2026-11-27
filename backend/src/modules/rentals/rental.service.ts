import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { Environment } from '../../config/environment';
import { enqueueNotice } from '../notifications/notification.events';
import { ListingService } from './listing.service';
import { PageDto, RequestRentalDto } from './rental.dto';
import { ListingRow, RentalRow, rentalView } from './rental.types';

@Injectable()
export class RentalService {
  constructor(
    private readonly db: PrismaService,
    private readonly listings: ListingService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  private async requireLicence(
    tx: Prisma.TransactionClient,
    userId: string,
    endsAt: Date,
  ) {
    const [valid] = await tx.$queryRaw<{ valid: boolean }[]>`
      SELECT EXISTS(SELECT 1 FROM licence_submissions WHERE user_id=${userId}::uuid
        AND status='approved' AND expires_on>=${endsAt}::date) AS valid`;
    if (!valid?.valid)
      throw new ForbiddenException(
        'An approved driving licence valid through the return date is required for self-drive rentals.',
      );
  }

  async submit(userId: string, input: RequestRentalDto) {
    // Canonical input gives retries stable meaning, independent of JSON key order.
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    if (
      !Number.isFinite(+startsAt) ||
      !Number.isFinite(+endsAt) ||
      !/(Z|[+-]\d{2}:\d{2})$/.test(input.startsAt) ||
      !/(Z|[+-]\d{2}:\d{2})$/.test(input.endsAt)
    ) {
      throw new BadRequestException(
        'Rental timestamps must include a timezone.',
      );
    }
    if (input.fulfillment === 'delivery' && !input.handover?.address.trim())
      throw new BadRequestException('Select a delivery location.');
    if (input.fulfillment === 'pickup' && input.handover)
      throw new BadRequestException('Pickup uses the listing location.');
    const hash = createHash('sha256')
      .update(
        JSON.stringify([
          input.listingId,
          startsAt.toISOString(),
          endsAt.toISOString(),
          input.drivingOption,
          input.fulfillment,
          input.handover?.address.trim(),
          input.handover?.latitude,
          input.handover?.longitude,
          input.message?.trim() ?? '',
        ]),
      )
      .digest('hex');

    const id = await this.db.$transaction(async (tx) => {
      // Serialize this renter's retries before checking the idempotency key.
      const [renter] = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM users WHERE id=${userId}::uuid AND status='active' FOR UPDATE`;
      if (!renter)
        throw new ForbiddenException('An active account is required.');
      const [previous] = await tx.$queryRaw<RentalRow[]>`
        SELECT * FROM rental_requests WHERE renter_id=${userId}::uuid AND idempotency_key=${input.idempotencyKey}::uuid`;
      if (previous) {
        if (previous.request_hash !== hash)
          throw new ConflictException(
            'This request key was used with different details.',
          );
        return previous.id;
      }
      const days = Math.ceil((+endsAt - +startsAt) / 86400000);
      if (+startsAt <= Date.now() || days < 1 || days > 90)
        throw new BadRequestException(
          'Choose future rental dates, up to 90 days.',
        );
      const [listing] = await tx.$queryRaw<
        ListingRow[]
      >`SELECT * FROM rental_listings WHERE id=${input.listingId}::uuid FOR UPDATE`;
      if (!listing || listing.status !== 'published')
        throw new NotFoundException('Available vehicle listing not found.');
      if (listing.owner_id === userId)
        throw new ConflictException('You cannot rent your own vehicle.');
      const [owner] = await tx.$queryRaw<{ active: boolean }[]>`
        SELECT EXISTS(SELECT 1 FROM users u JOIN user_roles r ON r.user_id=u.id
          WHERE u.id=${listing.owner_id}::uuid AND u.status='active' AND r.role='owner' AND r.status='active') AS active`;
      if (!owner?.active)
        throw new ConflictException(
          'This owner is not currently accepting requests.',
        );
      const [existing] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM rental_requests WHERE listing_id=${listing.id}::uuid AND
        ((renter_id=${userId}::uuid AND status IN ('requested','awaiting_payment')) OR
        (status IN ('awaiting_payment','confirmed') AND NOT reservation_released AND (
          (starts_at<${endsAt} AND ends_at>${startsAt}) OR EXISTS (SELECT 1 FROM rental_handovers h WHERE h.rental_id=rental_requests.id AND h.phase IN ('active','return_pending','disputed') AND ends_at<=now())))) LIMIT 1`;
      if (existing)
        throw new ConflictException(
          'An active request or reservation already exists for this vehicle and dates.',
        );
      if (input.drivingOption === 'selfDrive')
        await this.requireLicence(tx, userId, endsAt);
      if (
        input.drivingOption === 'chauffeur' &&
        listing.chauffeur_daily_fee === null
      )
        throw new BadRequestException('This vehicle does not offer a driver.');
      if (input.fulfillment === 'delivery' && listing.delivery_fee === null)
        throw new BadRequestException('This vehicle does not offer delivery.');
      const rental = listing.daily_rate * days;
      const chauffeur =
        input.drivingOption === 'chauffeur'
          ? listing.chauffeur_daily_fee! * days
          : 0;
      const delivery =
        input.fulfillment === 'delivery' ? listing.delivery_fee! : 0;
      const total = rental + chauffeur + delivery + listing.deposit;
      if (!Number.isSafeInteger(total) || total > 2147483647)
        throw new BadRequestException(
          'Rental total exceeds the supported amount.',
        );
      const point =
        input.fulfillment === 'delivery'
          ? input.handover!
          : {
              address: listing.pickup_address,
              latitude: listing.latitude,
              longitude: listing.longitude,
            };
      const deadline = new Date(
        Math.min(
          +startsAt,
          Date.now() +
            this.config.get('RENTAL_RESPONSE_HOURS', { infer: true }) * 3600000,
        ),
      );
      const snapshot = {
        catalogModelId: listing.catalog_model_id ?? null,
        modelYear: listing.model_year ?? null,
        id: listing.id,
        title: listing.title,
        imageUrl: listing.image_url,
        specs: listing.specs,
      };
      const [created] = await tx.$queryRaw<RentalRow[]>`
        INSERT INTO rental_requests(listing_id,owner_id,renter_id,idempotency_key,request_hash,starts_at,ends_at,days,
          driving_option,fulfillment,handover_address,latitude,longitude,message,listing_snapshot,daily_rate,
          rental_amount,deposit,chauffeur_amount,delivery_amount,total,response_deadline)
        VALUES (${listing.id}::uuid,${listing.owner_id}::uuid,${userId}::uuid,${input.idempotencyKey}::uuid,${hash},
          ${startsAt},${endsAt},${days},${input.drivingOption},${input.fulfillment},${point.address.trim()},
          ${point.latitude},${point.longitude},${input.message?.trim() ?? ''},${JSON.stringify(snapshot)}::jsonb,
          ${listing.daily_rate},${rental},${listing.deposit},${chauffeur},${delivery},${total},${deadline}) RETURNING *`;
      if (!created) throw new Error('Request insert failed.');
      await enqueueNotice(tx, {
        recipientId: listing.owner_id,
        eventKey: `${created.id}:requested`,
        kind: 'rental.requested',
        rentalId: created.id,
        workspace: 'owner',
        title: 'New booking request',
        body: 'A customer has requested your vehicle. Review the details.',
      });
      return created.id;
    });
    return this.get(userId, id);
  }

  async decide(ownerId: string, id: string, decision: 'accept' | 'decline') {
    await this.listings.requireOwner(ownerId);
    const [lookup] = await this.db.$queryRaw<
      RentalRow[]
    >`SELECT * FROM rental_requests WHERE id=${id}::uuid AND owner_id=${ownerId}::uuid`;
    if (!lookup) throw new NotFoundException('Booking request not found.');
    await this.db.$transaction(async (tx) => {
      // All competing acceptances lock the vehicle before the individual request.
      const [listing] = await tx.$queryRaw<
        ListingRow[]
      >`SELECT * FROM rental_listings WHERE id=${lookup.listing_id}::uuid FOR UPDATE`;
      const [request] = await tx.$queryRaw<
        RentalRow[]
      >`SELECT * FROM rental_requests WHERE id=${id}::uuid FOR UPDATE`;
      if (!request || !listing)
        throw new NotFoundException('Booking request not found.');
      if (
        (decision === 'accept' &&
          ['awaiting_payment', 'confirmed'].includes(request.status)) ||
        (decision === 'decline' && request.status === 'declined')
      )
        return;
      if (
        request.status !== 'requested' ||
        +request.response_deadline <= Date.now()
      )
        throw new ConflictException(
          'This request is no longer awaiting a response.',
        );
      if (decision === 'accept') {
        if (listing.status !== 'published')
          throw new ConflictException('The vehicle is unavailable.');
        const [renter] = await tx.$queryRaw<
          { active: boolean }[]
        >`SELECT status='active' AS active FROM users WHERE id=${request.renter_id}::uuid`;
        if (!renter?.active)
          throw new ConflictException('This customer account is unavailable.');
        if (request.driving_option === 'selfDrive')
          await this.requireLicence(tx, request.renter_id, request.ends_at);
        const [overlap] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM rental_requests WHERE listing_id=${listing.id}::uuid AND id<>${id}::uuid
          AND status IN ('awaiting_payment','confirmed') AND NOT reservation_released AND ((starts_at<${request.ends_at} AND ends_at>${request.starts_at}) OR EXISTS (SELECT 1 FROM rental_handovers h WHERE h.rental_id=rental_requests.id AND h.phase IN ('active','return_pending','disputed') AND ends_at<=now())) LIMIT 1`;
        if (overlap)
          throw new ConflictException(
            'Another booking already reserves these dates.',
          );
        const deadline = new Date(
          Math.min(
            +request.starts_at,
            Date.now() +
              this.config.get('RENTAL_PAYMENT_MINUTES', { infer: true }) *
                60000,
          ),
        );
        await tx.$executeRaw`UPDATE rental_requests SET status='awaiting_payment',payment_deadline=${deadline},decision_at=now(),updated_at=now() WHERE id=${id}::uuid`;
        await tx.$executeRaw`
          INSERT INTO payment_obligations(booking_reference,user_id,amount,rental_request_id,expires_at)
          VALUES (${id},${request.renter_id}::uuid,${request.total},${id}::uuid,${deadline})`;
      } else {
        await tx.$executeRaw`UPDATE rental_requests SET status='declined',decision_at=now(),updated_at=now() WHERE id=${id}::uuid`;
      }
      await enqueueNotice(tx, {
        recipientId: request.renter_id,
        eventKey: `${id}:${decision}`,
        kind: `rental.${decision}`,
        rentalId: id,
        workspace: 'renter',
        title: decision === 'accept' ? 'Request accepted' : 'Request declined',
        body:
          decision === 'accept'
            ? 'The owner accepted your request. Complete payment before the deadline.'
            : 'The owner declined your request. You can explore other cars.',
      });
    });
    return this.get(ownerId, id);
  }

  async cancel(userId: string, id: string) {
    await this.db.$transaction(async (tx) => {
      const [request] = await tx.$queryRaw<
        RentalRow[]
      >`SELECT * FROM rental_requests WHERE id=${id}::uuid AND renter_id=${userId}::uuid FOR UPDATE`;
      if (!request) throw new NotFoundException('Booking request not found.');
      if (request.status === 'canceled') return;
      if (request.status !== 'requested')
        throw new ConflictException(
          'Only a pending request can be canceled here.',
        );
      await tx.$executeRaw`UPDATE rental_requests SET status='canceled',updated_at=now() WHERE id=${id}::uuid`;
      await enqueueNotice(tx, {
        recipientId: request.owner_id,
        eventKey: `${id}:canceled`,
        kind: 'rental.canceled',
        rentalId: id,
        workspace: 'owner',
        title: 'Request canceled',
        body: 'The customer canceled their booking request.',
      });
    });
    return this.get(userId, id);
  }

  async get(userId: string, id: string) {
    const [row] = await this.db.$queryRaw<RentalRow[]>`
      SELECT r.*,to_jsonb(h) AS lifecycle,p.id AS payment_id,p.state AS payment_state,(SELECT a.state FROM payment_attempts a WHERE a.obligation_id=p.id ORDER BY a.created_at DESC LIMIT 1) AS payment_attempt_state,u.full_name AS renter_name,o.full_name AS owner_name,up.photo_url AS renter_photo_url,op.photo_url AS owner_photo_url
      FROM rental_requests r LEFT JOIN rental_handovers h ON h.rental_id=r.id LEFT JOIN payment_obligations p ON p.rental_request_id=r.id
      JOIN users u ON u.id=r.renter_id JOIN users o ON o.id=r.owner_id
      LEFT JOIN user_profiles up ON up.user_id=r.renter_id LEFT JOIN user_profiles op ON op.user_id=r.owner_id
      WHERE r.id=${id}::uuid AND (r.renter_id=${userId}::uuid OR r.owner_id=${userId}::uuid)`;
    if (!row) throw new NotFoundException('Booking request not found.');
    return rentalView(row);
  }

  async list(userId: string, owner: boolean, page: PageDto) {
    if (owner) await this.listings.requireOwner(userId);
    const rows = await this.db.$queryRaw<RentalRow[]>`
      SELECT r.*,to_jsonb(h) AS lifecycle,p.id AS payment_id,p.state AS payment_state,(SELECT a.state FROM payment_attempts a WHERE a.obligation_id=p.id ORDER BY a.created_at DESC LIMIT 1) AS payment_attempt_state,u.full_name AS renter_name,o.full_name AS owner_name,up.photo_url AS renter_photo_url,op.photo_url AS owner_photo_url
      FROM rental_requests r LEFT JOIN rental_handovers h ON h.rental_id=r.id LEFT JOIN payment_obligations p ON p.rental_request_id=r.id
      JOIN users u ON u.id=r.renter_id JOIN users o ON o.id=r.owner_id
      LEFT JOIN user_profiles up ON up.user_id=r.renter_id LEFT JOIN user_profiles op ON op.user_id=r.owner_id
      WHERE (CASE WHEN ${owner} THEN r.owner_id ELSE r.renter_id END)=${userId}::uuid
      ORDER BY r.created_at DESC,r.id DESC LIMIT ${page.limit} OFFSET ${page.offset}`;
    return rows.map(rentalView);
  }
}
