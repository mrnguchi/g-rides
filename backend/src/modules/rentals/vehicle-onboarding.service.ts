import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { ListingService } from './listing.service';
import { CreateVehicleDto, VehicleDetailsDto } from './vehicle-onboarding.dto';
import { resolveCatalogSelection } from './vehicle-catalog';
import { VehicleStorageService } from './vehicle-storage.service';

type VehicleRow = { id: string; owner_id: string; registration: string; details: VehicleDetailsDto; status: 'uploading' | 'pending_verification' | 'verified'; request_hash: string; submitted_at: Date | null };
type FileRow = { id: string; vehicle_id: string; slot: string; content_hash: string; public_id: string; mime_type: string; size_bytes: number };
const documentSlots = ['registration', 'insurance', 'roadworthiness', 'other'];
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class VehicleOnboardingService {
  constructor(private readonly db: PrismaService, private readonly listings: ListingService, private readonly storage: VehicleStorageService) {}

  private details(input: VehicleDetailsDto): VehicleDetailsDto {
    if (!resolveCatalogSelection(input.catalogModelId, input.modelYear)) throw new BadRequestException('Select a vehicle from the catalogue.');
    const registration = input.registration.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!/^[A-Z0-9][A-Z0-9 -]{1,29}$/.test(registration)) throw new BadRequestException('Enter a valid registration number.');
    this.listings.validateSpecs(input.specs);
    if (!input.pickup.address.trim()) throw new BadRequestException('Confirm a pickup location.');
    // Stable ordering makes replay comparison independent of JSON property order.
    return { catalogModelId: input.catalogModelId, modelYear: input.modelYear, registration, category: input.category,
      dailyRate: input.dailyRate, pickup: { address: input.pickup.address.trim(), latitude: input.pickup.latitude, longitude: input.pickup.longitude },
      mileageKm: input.mileageKm, specs: Object.fromEntries(Object.entries(input.specs).sort(([a],[b]) => a.localeCompare(b))), photoCount: input.photoCount };
  }
  private async owned(userId: string, id: string) {
    await this.listings.requireOwner(userId);
    const [row] = await this.db.$queryRaw<VehicleRow[]>`SELECT * FROM owner_vehicles WHERE id=${id}::uuid AND owner_id=${userId}::uuid`;
    if (!row) throw new NotFoundException('Vehicle not found.');
    return row;
  }
  private async view(row: VehicleRow) {
    const files = await this.db.$queryRaw<FileRow[]>`SELECT * FROM owner_vehicle_files WHERE vehicle_id=${row.id}::uuid ORDER BY slot`;
    const [availability] = await this.db.$queryRaw<{ state: string }[]>`SELECT rental_availability(${row.id}::uuid) AS state`;
    return { availability: availability?.state, id: row.id, ...row.details, status: row.status, submittedAt: row.submitted_at,
      files: files.map(file => ({ id: file.id, slot: file.slot, mimeType: file.mime_type, sizeBytes: file.size_bytes,
        // Private document URLs are issued only by the dedicated access endpoint.
        url: file.slot.startsWith('photo-') ? this.storage.accessUrl(file.public_id) : undefined })) };
  }
  async list(userId: string, limit: number, offset: number) {
    await this.listings.requireOwner(userId);
    const rows = await this.db.$queryRaw<VehicleRow[]>`SELECT * FROM owner_vehicles WHERE owner_id=${userId}::uuid ORDER BY created_at DESC,id DESC LIMIT ${limit} OFFSET ${offset}`;
    return Promise.all(rows.map(row => this.view(row)));
  }
  async get(userId: string, id: string) { return this.view(await this.owned(userId, id)); }
  async update(userId: string, id: string, input: VehicleDetailsDto) {
    await this.owned(userId, id);
    const details = this.details(input);
    try {
      await this.db.$transaction(async tx => {
        const [row] = await tx.$queryRaw<VehicleRow[]>`SELECT * FROM owner_vehicles WHERE id=${id}::uuid AND owner_id=${userId}::uuid FOR UPDATE`;
        if (!row) throw new NotFoundException('Vehicle not found.');
        if (!['uploading', 'pending_verification', 'verified'].includes(row.status)) throw new ConflictException('This vehicle can no longer be edited here. Refresh your fleet.');
        if (details.photoCount !== row.details.photoCount) throw new BadRequestException('Photo count cannot be changed when editing vehicle details.');
        // Preserve file slots, review status and the original creation fingerprint for safe retries.
        await tx.$executeRaw`UPDATE owner_vehicles SET registration=${details.registration}, details=details || ${JSON.stringify({...details, mileageKm: details.mileageKm ?? null})}::jsonb, updated_at=now() WHERE id=${id}::uuid`;
        if (row.status === 'verified') {
          const identity = resolveCatalogSelection(details.catalogModelId, details.modelYear)!;
          await tx.$executeRaw`UPDATE rental_listings SET title=${identity.title},catalog_model_id=${identity.id},model_year=${identity.year},daily_rate=${details.dailyRate},pickup_address=${details.pickup.address},latitude=${details.pickup.latitude},longitude=${details.pickup.longitude},specs=${JSON.stringify(details.specs)}::jsonb,version=version+1,updated_at=now() WHERE id=${id}::uuid AND owner_id=${userId}::uuid`;
        }
      });
    } catch (error) {
      const databaseError = error as { code?: string; meta?: { code?: string } };
      if (databaseError.code === 'P2002' || databaseError.meta?.code === '23505') throw new ConflictException('This registration is already in your fleet.');
      throw error;
    }
    return this.get(userId, id);
  }
  async create(userId: string, input: CreateVehicleDto) {
    await this.listings.requireOwner(userId);
    const details = this.details(input);
    const fingerprint = hash(JSON.stringify(details));
    // Unique keys protect both retries and accidental submissions of the same plate.
    const row = await this.db.$transaction(async tx => {
      await tx.$executeRaw`INSERT INTO owner_vehicles(owner_id,idempotency_key,request_hash,registration,details)
        VALUES (${userId}::uuid,${input.idempotencyKey}::uuid,${fingerprint},${details.registration},${JSON.stringify(details)}::jsonb) ON CONFLICT DO NOTHING`;
      const [saved] = await tx.$queryRaw<VehicleRow[]>`SELECT * FROM owner_vehicles WHERE owner_id=${userId}::uuid AND idempotency_key=${input.idempotencyKey}::uuid`;
      if (!saved) throw new ConflictException('This registration is already in your fleet. Open the existing vehicle.');
      if (saved.request_hash !== fingerprint) throw new ConflictException('This submission has different details. Open the existing vehicle to continue.');
      return saved;
    });
    return this.view(row);
  }
  async upload(userId: string, id: string, slot: string, buffer: Buffer) {
    const owned = await this.owned(userId, id);
    const photo = /^photo-[0-9]$/.test(slot);
    if ((!photo && !documentSlots.includes(slot)) || (photo && Number(slot.slice(6)) >= owned.details.photoCount)) throw new BadRequestException('Invalid vehicle file slot.');
    const contentHash = hash(buffer);
    const file = await this.storage.prepare(buffer, photo);
    await this.db.$transaction(async tx => {
      // Serialize uploads and submission for this vehicle; no partial review submissions.
      const [row] = await tx.$queryRaw<VehicleRow[]>`SELECT * FROM owner_vehicles WHERE id=${id}::uuid AND owner_id=${userId}::uuid FOR UPDATE`;
      if (!row) throw new NotFoundException('Vehicle not found.');
      const [existing] = await tx.$queryRaw<FileRow[]>`SELECT * FROM owner_vehicle_files WHERE vehicle_id=${id}::uuid AND slot=${slot}`;
      if (existing?.content_hash === contentHash) return;
      if (row.status !== 'uploading') throw new ConflictException('This vehicle has already been submitted for verification.');
      if (existing) throw new ConflictException('A different file is already saved in this slot. Resume with the original selection.');
      // Stable path + overwrite:false makes a retry safe even if the previous DB commit failed.
      const publicId = `grides/vehicles/${userId}/${id}/${slot}-${contentHash}.${file.extension}`;
      await this.storage.upload(publicId, file.buffer);
      await tx.$executeRaw`INSERT INTO owner_vehicle_files(vehicle_id,slot,content_hash,public_id,mime_type,size_bytes)
        VALUES (${id}::uuid,${slot},${contentHash},${publicId},${file.mime},${file.buffer.length})`;
    }, { timeout: 60000, maxWait: 10000 });
    return { saved: true };
  }
  async submit(userId: string, id: string) {
    await this.owned(userId, id);
    await this.db.$transaction(async tx => {
      const [row] = await tx.$queryRaw<VehicleRow[]>`SELECT * FROM owner_vehicles WHERE id=${id}::uuid AND owner_id=${userId}::uuid FOR UPDATE`;
      if (!row) throw new NotFoundException('Vehicle not found.');
      if (row.status === 'pending_verification' || row.status === 'verified') return;
      const files = await tx.$queryRaw<{ slot: string }[]>`SELECT slot FROM owner_vehicle_files WHERE vehicle_id=${id}::uuid`;
      const required = [...documentSlots, ...Array.from({length: row.details.photoCount}, (_, i) => `photo-${i}`)];
      if (required.some(slot => !files.some(file => file.slot === slot))) throw new BadRequestException('Upload all selected photos and the four required documents before submitting.');
      await tx.$executeRaw`UPDATE owner_vehicles SET status='pending_verification',submitted_at=now(),updated_at=now() WHERE id=${id}::uuid`;
    });
    return this.get(userId, id);
  }
  async access(userId: string, id: string, fileId: string) {
    await this.owned(userId, id);
    const [file] = await this.db.$queryRaw<FileRow[]>`SELECT * FROM owner_vehicle_files WHERE id=${fileId}::uuid AND vehicle_id=${id}::uuid`;
    if (!file) throw new NotFoundException('Document not found.');
    return { url: this.storage.accessUrl(file.public_id), expiresIn: 120 };
  }
}
