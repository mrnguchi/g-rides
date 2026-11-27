import type { Coordinate, Vehicle } from './map';

export type RentalStatus = 'active' | 'canceled' | 'completed' | 'confirmed' | 'awaiting_payment';

export type RentalRecord = {
  paymentId?: string;
  paymentAttemptState?: string;
  amountDueXaf?: number;
  ownerName?: string;
  ownerPhotoUrl?: string | null;
  pricing?: { rentalAmount: number; chauffeurAmount: number; deliveryAmount: number; deposit: number; total: number };
  bookingReference: string;
  depositXaf: number;
  driver: string;
  durationLabel: string;
  endDate: string;
  endTime: string;
  id: string;
  insured: string;
  pickupDate: string;
  pickupLocation: string;
  handoverCoordinate?: Coordinate;
  pickupTime: string;
  pickupType: string;
  startDate: string;
  startTime: string;
  status: RentalStatus;
  totalPaidXaf: number;
  vehicle: Vehicle;
};
