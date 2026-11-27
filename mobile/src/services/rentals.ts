import * as Crypto from "expo-crypto";
import { developmentVehicleImage } from '../constants/developmentVehicleImages.generated';
import * as SecureStore from "expo-secure-store";
import { authenticatedRequest, ApiError } from "./auth";
import type { Vehicle } from "../types/map";
import type { BookingRequest } from "../types/booking";
import type { RentalRecord } from "../types/rental";
import type { OwnerBooking } from "../constants/mockOwnerBookings";
import type { FleetEdits } from "../types/fleet";
import { catalogImage, catalogModel, vehiclePlaceholder } from '../utils/vehicleCatalog';

export type Listing = {
  availability?: 'available' | 'reserved' | 'rented' | 'unavailable';
  catalog_model_id?: string | null;
  model_year?: number | null;
  id: string;
  owner_id: string;
  title: string;
  daily_rate: number;
  deposit: number;
  delivery_fee: number | null;
  chauffeur_daily_fee: number | null;
  pickup_address: string;
  latitude: number;
  longitude: number;
  specs: Record<string, unknown>;
  image_url: string | null;
  status: "draft" | "published" | "unavailable";
};
export type Rental = {
  lifecycle?: RentalLifecycle | null;
  id: string;
  listingId: string;
  ownerId: string;
  renterId: string;
  ownerName: string;
  ownerPhotoUrl?: string | null;
  renterPhotoUrl?: string | null;
  renterName: string;
  status:
    | "requested"
    | "awaiting_payment"
    | "confirmed"
    | "declined"
    | "canceled"
    | "expired";
  startsAt: string;
  endsAt: string;
  durationDays: number;
  createdAt: string;
  drivingOption: "selfDrive" | "chauffeur";
  fulfillment: "pickup" | "delivery";
  message: string;
  handover: { address: string; latitude: number; longitude: number };
  vehicle: {
    catalogModelId?: string | null;
    modelYear?: number | null;
    id: string;
    title: string;
    imageUrl: string | null;
    specs: Record<string, unknown>;
  };
  pricing: {
    dailyRate: number;
    rentalAmount: number;
    deposit: number;
    chauffeurAmount: number;
    deliveryAmount: number;
    total: number;
  };
  responseDeadline: string;
  paymentDeadline: string | null;
  paymentId: string | null;
  paymentState: string | null;
  paymentAttemptState?: string | null;
};
export type RentalInput = Pick<Rental, "drivingOption" | "fulfillment"> & {
  listingId: string;
  startsAt: string;
  endsAt: string;
  message?: string;
  handover?: Rental["handover"];
};
const call = <T>(path: string, body?: unknown, method?: string) =>
  authenticatedRequest<T>(path, body, { resource: "rentals", method });
export async function rentalPages<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  for (let offset = 0; ; offset += 50) {
    const page = await call<T[]>(`${path}?limit=50&offset=${offset}`);
    all.push(...page);
    if (page.length < 50) return all;
  }
}
export const getRental = (id: string) => call<Rental>(`requests/${id}`);
export type RentalLifecycle = {
  phase: 'awaiting_handover' | 'active' | 'return_pending' | 'disputed' | 'completed';
  owner_handover_at?: string | null; renter_handover_at?: string | null;
  owner_return_at?: string | null; renter_return_at?: string | null;
  started_at?: string | null; completed_at?: string | null; problem?: string | null;
  receipt?: { reference: string; issuedAt: string; bookedPickup: string; bookedReturn: string;
    startedAt: string; renterReturnedAt: string; ownerAcceptedAt: string;
    currency: string; rentalAmount: number; chauffeurAmount: number; deliveryAmount: number;
    deposit: number; totalPaid: number; depositStatus: string; paymentStatus: string } | null;
};
export const confirmRentalHandover = (id: string, action: 'handover' | 'return' | 'report', problem?: string) =>
  call<Rental>(`requests/${id}/handover`, { action, problem });
export const decideRental = (id: string, decision: "accept" | "decline") =>
  call<Rental>(`requests/${id}/decision`, { decision });
export const cancelRental = (id: string) =>
  call<Rental>(`requests/${id}/cancel`, {});
export const saveListingEdits = (listing: Listing, edits: FleetEdits) =>
  call<Listing>(
    `owner/listings/${listing.id}`,
    {
      title: listing.title,
      catalogModelId: edits.catalogModelId ?? listing.catalog_model_id ?? undefined,
      modelYear: edits.modelYear ?? listing.model_year ?? undefined,
      dailyRate: edits.dailyRate ?? listing.daily_rate,
      deposit: listing.deposit,
      deliveryFee: listing.delivery_fee,
      chauffeurDailyFee: listing.chauffeur_daily_fee,
      address: listing.pickup_address,
      latitude: listing.latitude,
      longitude: listing.longitude,
      imageUrl: listing.image_url,
      status:
        edits.status === "Available"
          ? "published"
          : edits.status === "Maintenance"
            ? "unavailable"
            : listing.status,
      specs: {
        ...listing.specs,
        ...edits.features,
        seats: edits.seats,
        doors: edits.doors,
        drivetrain: edits.drivetrain,
        transmission:
          edits.transmission === "Not specified"
            ? undefined
            : edits.transmission,
        fuelType: edits.fuelType,
        airConditioning: edits.airConditioning,
      },
    },
    "PUT",
  );

// Retain one unresolved submission per account/listing across app restarts. A
// timeout must be resolved before submitting changed details with a new key.
export async function submitRental(
  userId: string,
  input: RentalInput,
): Promise<Rental> {
  const key = `rental-draft.${userId}.${input.listingId}`;
  const stored = await SecureStore.getItemAsync(key);
  const payload = stored
    ? JSON.parse(stored)
    : { ...input, idempotencyKey: Crypto.randomUUID() };
  await SecureStore.setItemAsync(key, JSON.stringify(payload));
  try {
    const result = await call<Rental>("requests", payload);
    await SecureStore.deleteItemAsync(key);
    return result;
  } catch (error) {
    if (
      error instanceof ApiError &&
      [400, 403, 404, 409, 422].includes(error.status)
    )
      await SecureStore.deleteItemAsync(key);
    throw error;
  }
}

export function listingVehicle(listing: Listing): Vehicle {
  const identity = catalogModel(listing.catalog_model_id ?? undefined);
  const [brand, ...model] = listing.title.split(" ");
  const image = developmentVehicleImage(listing.image_url) ?? (identity
    ? catalogImage(identity.id, listing.model_year ?? undefined) ?? vehiclePlaceholder
    : listing.image_url ? { uri: listing.image_url } : vehiclePlaceholder);
  const specs = listing.specs;
  return {
    id: listing.id,
    brand: identity?.brand ?? brand,
    model: identity?.model ?? model.join(" "),
    modelYear: listing.model_year ?? undefined,
    image,
    markerImage: image,
    available: listing.status === "published" && listing.availability === "available",
    category: "Cars",
    distanceKm: 0,
    rating: 0,
    coordinate: { latitude: listing.latitude, longitude: listing.longitude },
    pricePerDayXaf: listing.daily_rate,
    transmission: specs.transmission as Vehicle["transmission"],
    fuelType: specs.fuelType as Vehicle["fuelType"],
    seats: specs.seats as number | undefined,
    doors: specs.doors as number | undefined,
    drivetrain: specs.drivetrain as Vehicle["drivetrain"],
    airConditioning: specs.airConditioning as boolean | undefined,
    features: specs as Vehicle["features"],
    rentalTerms: {
      depositXaf: listing.deposit,
      pickupLocation: listing.pickup_address,
      deliveryFeeXaf: listing.delivery_fee ?? undefined,
      chauffeurFeePerDayXaf: listing.chauffeur_daily_fee ?? undefined,
    },
  };
}
export function rentalVehicle(r: Rental): Vehicle {
  return listingVehicle({
    catalog_model_id: r.vehicle.catalogModelId,
    model_year: r.vehicle.modelYear,
    id: r.listingId,
    owner_id: r.ownerId,
    title: r.vehicle.title,
    daily_rate: r.pricing.dailyRate,
    deposit: r.pricing.deposit,
    delivery_fee:
      r.fulfillment === "delivery" ? r.pricing.deliveryAmount : null,
    chauffeur_daily_fee:
      r.drivingOption === "chauffeur"
        ? r.pricing.chauffeurAmount / r.durationDays
        : null,
    pickup_address: r.handover.address,
    latitude: r.handover.latitude,
    longitude: r.handover.longitude,
    specs: r.vehicle.specs,
    image_url: r.vehicle.imageUrl,
    status: "published",
  });
}
const time = (value: string) =>
  new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const rentalReference = (id: string) =>
  `GR${id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
export function bookingView(r: Rental): BookingRequest {
  return {
    ownerName: r.ownerName,
    ownerPhotoUrl: r.ownerPhotoUrl,
    id: r.id,
    bookingReference: rentalReference(r.id),
    vehicle: rentalVehicle(r),
    createdAt: r.createdAt,
    status:
      r.status === "requested"
        ? "pending"
        : r.status === "declined"
          ? "declined"
          : r.status === "expired"
            ? "expired"
            : "canceled",
    startDate: r.startsAt,
    endDate: r.endsAt,
    pickupTime: time(r.startsAt),
    durationDays: r.durationDays,
    drivingOption: r.drivingOption,
    fulfillment: r.fulfillment,
    handoverAddress: r.handover.address,
    handoverCoordinate: r.handover,
    message: r.message,
    chauffeurFeeXaf: r.pricing.chauffeurAmount,
    depositXaf: r.pricing.deposit,
    fulfillmentFeeXaf: r.pricing.deliveryAmount,
    rentalAmountXaf: r.pricing.rentalAmount,
    totalDueAfterApprovalXaf: r.pricing.total,
  };
}
export function rentalView(r: Rental): RentalRecord {
  return {
    id: r.id,
    bookingReference: rentalReference(r.id),
    vehicle: rentalVehicle(r),
    status: r.lifecycle?.phase === 'completed' ? 'completed' : r.lifecycle && ['active', 'return_pending', 'disputed'].includes(r.lifecycle.phase) ? 'active' :
      r.status === "awaiting_payment"
        ? "awaiting_payment"
        : r.status === "confirmed"
          ? "confirmed"
          : "canceled",
    startDate: date(r.startsAt),
    endDate: date(r.endsAt),
    startTime: time(r.startsAt),
    endTime: time(r.endsAt),
    pickupDate: date(r.startsAt),
    pickupTime: time(r.startsAt),
    pickupLocation: r.handover.address,
    handoverCoordinate: r.handover,
    pickupType: r.fulfillment === "delivery" ? "Delivery" : "Pickup",
    driver: r.drivingOption === "chauffeur" ? "With driver" : "Self drive",
    durationLabel: `${r.durationDays} days`,
    insured: "Confirm with owner",
    depositXaf: r.pricing.deposit,
    totalPaidXaf: r.paymentState === "paid" ? r.pricing.total : 0,
    amountDueXaf: r.pricing.total,
    paymentId: r.paymentId ?? undefined,
    paymentAttemptState: r.paymentAttemptState ?? undefined,
    ownerName: r.ownerName,
    ownerPhotoUrl: r.ownerPhotoUrl,
    pricing: r.pricing,
  };
}
export function ownerBookingView(r: Rental): OwnerBooking {
  const statuses = {
    requested: "Requested",
    awaiting_payment: "Awaiting payment",
    confirmed: "Confirmed",
    declined: "Declined",
    canceled: "Cancelled",
    expired: "Expired",
  } as const;
  return {
    id: r.id,
    vehicle: rentalVehicle(r),
    renter: r.renterName,
    renterPhotoUrl: r.renterPhotoUrl,
    conversationId: "",
    pickup: r.startsAt,
    returnAt: r.endsAt,
    days: r.durationDays,
    status: r.lifecycle?.phase === 'completed' ? 'Completed' : r.lifecycle && ['active', 'return_pending', 'disputed'].includes(r.lifecycle.phase) ? 'In progress' : statuses[r.status],
    pickupType: r.fulfillment === "delivery" ? "Delivery" : "Pickup",
    location: r.handover.address,
    payment:
      r.paymentState === "paid"
        ? "Paid"
        : r.status === "awaiting_payment"
          ? "Awaiting payment"
          : "No payment collected",
    fulfillment: r.fulfillment,
    handoverCoordinate: r.handover,
    drivingOption: r.drivingOption,
    message: r.message,
    totalXaf: r.pricing.total,
  };
}
