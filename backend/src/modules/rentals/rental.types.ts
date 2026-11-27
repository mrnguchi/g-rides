export type ListingRow = {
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
  status: string;
};
export type RentalRow = {
  lifecycle?: import('./handover.state').Handover | null;
  id: string;
  listing_id: string;
  owner_id: string;
  renter_id: string;
  request_hash: string;
  starts_at: Date;
  ends_at: Date;
  days: number;
  driving_option: string;
  fulfillment: string;
  handover_address: string;
  latitude: number;
  longitude: number;
  message: string;
  listing_snapshot: Record<string, unknown>;
  daily_rate: number;
  rental_amount: number;
  deposit: number;
  chauffeur_amount: number;
  delivery_amount: number;
  total: number;
  status: string;
  response_deadline: Date;
  payment_deadline: Date | null;
  created_at: Date;
  updated_at: Date;
  payment_id?: string | null;
  payment_state?: string | null;
  payment_attempt_state?: string | null;
  renter_name?: string;
  owner_name?: string;
  owner_photo_url?: string | null;
  renter_photo_url?: string | null;
};

export function rentalView(row: RentalRow) {
  return {
    id: row.id,
    listingId: row.listing_id,
    ownerId: row.owner_id,
    renterId: row.renter_id,
    renterName: row.renter_name,
    ownerName: row.owner_name,
    ownerPhotoUrl: row.owner_photo_url ?? null,
    renterPhotoUrl: row.renter_photo_url ?? null,
    status: row.status,
    lifecycle: row.lifecycle ?? null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    durationDays: row.days,
    drivingOption: row.driving_option,
    fulfillment: row.fulfillment,
    handover: {
      address: row.handover_address,
      latitude: row.latitude,
      longitude: row.longitude,
    },
    message: row.message,
    vehicle: row.listing_snapshot,
    pricing: {
      currency: 'XAF',
      dailyRate: row.daily_rate,
      rentalAmount: row.rental_amount,
      deposit: row.deposit,
      chauffeurAmount: row.chauffeur_amount,
      deliveryAmount: row.delivery_amount,
      total: row.total,
    },
    responseDeadline: row.response_deadline,
    paymentDeadline: row.payment_deadline,
    paymentId: row.payment_id ?? null,
    paymentState: row.payment_state ?? null,
    paymentAttemptState: row.payment_attempt_state ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
