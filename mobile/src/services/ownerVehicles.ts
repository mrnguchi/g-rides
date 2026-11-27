import * as Crypto from 'expo-crypto';
import { developmentVehicleImage } from '../constants/developmentVehicleImages.generated';
import * as SecureStore from 'expo-secure-store';
import { File } from 'expo-file-system';
import { authenticatedRequest } from './auth';
import type { VehicleFormValues } from '../components/VehicleFormSheet';
import type { FleetItem } from '../types/fleet';
import type { VehicleDocument } from '../types/vehicle';
import { catalogImage, catalogModel, vehiclePlaceholder } from '../utils/vehicleCatalog';

export type OwnerVehicle = {
  developmentImageAsset?: string;
  availability?: 'available' | 'reserved' | 'rented' | 'unavailable';
  id: string; catalogModelId: string; modelYear: number; registration: string; category: string;
  dailyRate?: number; pickup?: import('../components/VehicleLocationPicker').VehiclePickup;
  mileageKm?: number; specs: Record<string, unknown>; photoCount: number;
  status: 'uploading' | 'pending_verification' | 'verified'; submittedAt: string | null;
  files: { id: string; slot: string; mimeType: string; sizeBytes: number; url?: string }[];
};
const call = <T>(path: string, body?: unknown) => authenticatedRequest<T>(`owner/vehicles${path}`, body, { resource: 'rentals' });
export const getOwnerVehicle = (id: string) => call<OwnerVehicle>(`/${id}`);
export async function updateOwnerVehicle(vehicle: OwnerVehicle, edits: import('../types/fleet').FleetEdits) {
  const cleanSpec = (value?: string) => !value || ['unknown', 'Not specified'].includes(value) ? undefined : value;
  const payload = {
    catalogModelId: edits.catalogModelId, modelYear: edits.modelYear,
    registration: edits.registration ?? vehicle.registration, category: edits.category ?? vehicle.category,
    mileageKm: edits.mileageKm, dailyRate: edits.dailyRate, pickup: edits.pickup,
    photoCount: vehicle.photoCount,
    specs: { ...vehicle.specs, ...edits.features, seats: edits.seats, doors: edits.doors,
      drivetrain: edits.drivetrain, airConditioning: edits.airConditioning,
      transmission: cleanSpec(edits.transmission), fuelType: cleanSpec(edits.fuelType) },
  };
  return authenticatedRequest<OwnerVehicle>(`owner/vehicles/${vehicle.id}`, payload, { resource: 'rentals', method: 'PATCH' });
}
export const finishOwnerVehicle = (id: string) => call<OwnerVehicle>(`/${id}/submit`, {});
export const getVehicleDocumentAccess = (id: string, fileId: string) => call<{ url: string }>(`/${id}/files/${fileId}/access`);
export const vehicleDocumentNames: Record<string, string> = { registration: 'Carte grise', insurance: 'Insurance certificate', roadworthiness: 'Visite technique', other: 'National ID or passport' };

export function uploadVehicleFile(id: string, slot: string, uri: string) {
  const file = new File(uri);
  if (!file.exists || !file.size || file.size > 10 * 1024 * 1024) throw new Error('Select a readable file up to 10 MB.');
  const form = new FormData();
  form.append('file', file);
  return authenticatedRequest(`owner/vehicles/${id}/files/${encodeURIComponent(slot)}`, undefined,
    { resource: 'rentals', method: 'POST', form, timeoutMs: 90000 });
}

export async function submitOwnerVehicle(userId: string, values: VehicleFormValues, progress: (message: string) => void = () => {}) {
  const photos = values.ownerPhotos ?? [];
  const documents = values.documents ?? [];
  if (!values.catalogModelId || photos.length < 1 || photos.length > 10 || Object.keys(vehicleDocumentNames).some(kind => !documents.some(doc => doc.kind === kind && doc.uri))) throw new Error('Choose your vehicle, photos and all four documents.');
  if (!Number.isInteger(values.dailyRate) || values.dailyRate! < 1 || values.dailyRate! > 10000000 || !values.pickup) throw new Error('Set a daily price and confirm the pickup location.');
  const capitalise = (text: string) => text === 'unknown' ? undefined : text[0].toUpperCase() + text.slice(1);
  const payload = { catalogModelId: values.catalogModelId, modelYear: values.year,
    registration: values.registrationNumber.trim().toUpperCase(), category: values.category, mileageKm: values.mileageKm,
    dailyRate: values.dailyRate, pickup: values.pickup,
    photoCount: photos.length, specs: { ...values.features, seats: values.seats, doors: values.doors, drivetrain: values.drivetrain,
      airConditioning: values.airConditioning, fuelType: capitalise(values.fuelType), transmission: capitalise(values.transmission) } };
  const uploads = [...photos.map((photo, index) => ({ slot: `photo-${index}`, uri: photo.uri })), ...documents.map(doc => ({ slot: doc.kind, uri: doc.uri! }))];
  const fingerprint = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify({ payload, uploads }));
  const key = `vehicle-submit.${userId}.${fingerprint}`;
  let idempotencyKey = await SecureStore.getItemAsync(key);
  if (!idempotencyKey) { idempotencyKey = Crypto.randomUUID(); await SecureStore.setItemAsync(key, idempotencyKey); }
  progress('Saving vehicle…');
  const vehicle = await call<OwnerVehicle>('', { ...payload, idempotencyKey });
  // Keep the key after success too: a lost final response must not create another vehicle.
  if (vehicle.status !== 'uploading') return vehicle;
  for (let index = 0; index < uploads.length; index++) {
    const upload = uploads[index];
    if (vehicle.files.some(file => file.slot === upload.slot)) continue;
    progress(`Uploading ${index + 1} of ${uploads.length}…`);
    await uploadVehicleFile(vehicle.id, upload.slot, upload.uri);
  }
  progress('Submitting for verification…');
  return finishOwnerVehicle(vehicle.id);
}

export function ownerVehicleFleetItem(vehicle: OwnerVehicle): FleetItem {
  const model = catalogModel(vehicle.catalogModelId);
  const specs = vehicle.specs;
  return { id: vehicle.id, submission: vehicle, catalogModelId: vehicle.catalogModelId, modelYear: vehicle.modelYear,
    name: model ? `${model.brand} ${model.model}` : 'Vehicle', year: String(vehicle.modelYear), registration: vehicle.registration,
    dailyRate: vehicle.dailyRate, pickup: vehicle.pickup, mileageKm: vehicle.mileageKm, rating: 0,
    category: vehicle.category, image: developmentVehicleImage(vehicle.developmentImageAsset) ?? catalogImage(vehicle.catalogModelId, vehicle.modelYear) ?? vehiclePlaceholder,
    status: vehicle.status === 'uploading' ? 'Upload incomplete' : vehicle.status === 'verified' ? vehicle.availability === 'rented' ? 'Rented' : vehicle.availability === 'reserved' ? 'Reserved' : vehicle.availability === 'available' ? 'Available' : 'Unavailable' : 'Pending verification', bookings: 0, earnings: 0,
    transmission: typeof specs.transmission === 'string' ? specs.transmission : 'Not specified',
    seats: specs.seats as number | undefined, doors: specs.doors as number | undefined, drivetrain: specs.drivetrain as FleetItem['drivetrain'],
    fuelType: specs.fuelType as string | undefined, airConditioning: specs.airConditioning as boolean | undefined, features: specs as FleetItem['features'],
    ownerPhotos: vehicle.files.filter(file => file.slot.startsWith('photo-') && file.url).map(file => ({ uri: file.url! })),
    documents: vehicle.files.filter(file => !file.slot.startsWith('photo-')).map(file => ({ id: file.id, kind: file.slot as VehicleDocument['kind'], name: vehicleDocumentNames[file.slot], mimeType: file.mimeType, sizeBytes: file.sizeBytes, status: vehicle.status === 'verified' ? 'verified' : 'pending' })) };
}
