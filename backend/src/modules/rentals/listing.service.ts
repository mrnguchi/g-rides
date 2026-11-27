import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ListingDto, PageDto } from './rental.dto';
import type { ListingRow } from './rental.types';
import { resolveCatalogSelection } from './vehicle-catalog';

const specChoices: Record<string, readonly unknown[]> = {
  transmission: ['Automatic', 'Manual'],
  fuelType: ['Petrol', 'Diesel', 'Hybrid', 'Electric'],
  seats: Array.from({ length: 20 }, (_, i) => i + 1),
  doors: [2, 3, 4, 5, 6],
  drivetrain: ['FWD', 'RWD', 'AWD', '4WD'],
  airConditioning: [true, false],
  camera360: [true, false],
  reverseCamera: [true, false],
  airbags: [true, false],
  heatedSeats: [true, false],
  sunroof: [true, false],
  pushStart: [true, false],
  audioSystem: [true, false],
  childSeat: [true, false],
};

@Injectable()
export class ListingService {
  constructor(private readonly db: PrismaService) {}

  async requireOwner(userId: string) {
    const role = await this.db.user_roles.findUnique({
      where: { user_id_role: { user_id: userId, role: 'owner' } },
    });
    if (role?.status !== 'active')
      throw new ForbiddenException('An active owner account is required.');
  }

  private validate(input: ListingDto) {
    if (!input.title.trim() || !input.address.trim())
      throw new BadRequestException('Enter a title and pickup address.');
    this.validateSpecs(input.specs ?? {});
  }

  validateSpecs(specs: Record<string, unknown>) {
    for (const [key, value] of Object.entries(specs)) {
      const choices = Object.hasOwn(specChoices, key) ? specChoices[key] : undefined;
      if (!choices || !choices.includes(value))
        throw new BadRequestException(`Invalid car specification: ${key}.`);
    }
  }

  async create(userId: string, input: ListingDto) {
    await this.requireOwner(userId);
    this.validate(input);
    const identity = resolveCatalogSelection(input.catalogModelId, input.modelYear);
    if (!identity) throw new BadRequestException('Choose a vehicle model and year from the catalogue.');
    const [listing] = await this.db.$queryRaw<ListingRow[]>`
      INSERT INTO rental_listings(owner_id,title,daily_rate,deposit,delivery_fee,chauffeur_daily_fee,
        pickup_address,latitude,longitude,specs,image_url,status,catalog_model_id,model_year)
      VALUES (${userId}::uuid,${identity.title},${input.dailyRate},${input.deposit},${input.deliveryFee ?? null},
        ${input.chauffeurDailyFee ?? null},${input.address.trim()},${input.latitude},${input.longitude},
        ${JSON.stringify(input.specs ?? {})}::jsonb,${input.imageUrl ?? null},${input.status},${identity.id},${identity.year}) RETURNING *`;
    return listing;
  }

  async update(userId: string, id: string, input: ListingDto) {
    await this.requireOwner(userId);
    this.validate(input);
    const identity = resolveCatalogSelection(input.catalogModelId, input.modelYear);
    // Existing requests keep their original price/location snapshot.
    const [listing] = await this.db.$queryRaw<ListingRow[]>`
      UPDATE rental_listings SET title=CASE
        WHEN ${identity?.id ?? null}::text IS NOT NULL THEN ${identity?.title ?? input.title.trim()}
        WHEN catalog_model_id IS NOT NULL THEN title ELSE ${input.title.trim()} END,
        catalog_model_id=COALESCE(${identity?.id ?? null},catalog_model_id),
        model_year=COALESCE(${identity?.year ?? null}::int,model_year),
        daily_rate=${input.dailyRate},deposit=${input.deposit},
        delivery_fee=${input.deliveryFee ?? null},chauffeur_daily_fee=${input.chauffeurDailyFee ?? null},
        pickup_address=${input.address.trim()},latitude=${input.latitude},longitude=${input.longitude},
        specs=${JSON.stringify(input.specs ?? {})}::jsonb,image_url=${input.imageUrl ?? null},
        status=${input.status},version=version+1,updated_at=now()
      WHERE id=${id}::uuid AND owner_id=${userId}::uuid RETURNING *`;
    if (!listing) throw new NotFoundException('Vehicle listing not found.');
    return listing;
  }

  async list(userId: string, mine: boolean, page: PageDto) {
    if (mine) {
      await this.requireOwner(userId);
      return this.db.$queryRaw<
        ListingRow[]
      >`SELECT *,rental_availability(id) AS availability FROM rental_listings WHERE owner_id=${userId}::uuid ORDER BY created_at DESC,id DESC LIMIT ${page.limit} OFFSET ${page.offset}`;
    }
    return this.db.$queryRaw<ListingRow[]>`
      SELECT l.*,rental_availability(l.id) AS availability FROM rental_listings l JOIN users u ON u.id=l.owner_id
      JOIN user_roles r ON r.user_id=l.owner_id AND r.role='owner' AND r.status='active'
      WHERE l.status='published' AND u.status='active'
      ORDER BY l.created_at DESC,l.id DESC LIMIT ${page.limit} OFFSET ${page.offset}`;
  }
}
