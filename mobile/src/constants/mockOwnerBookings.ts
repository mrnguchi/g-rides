import { MOCK_HOME_VEHICLES } from './mockVehicles';
import type { Coordinate } from '../types/map';

export type OwnerBookingStatus = 'Requested' | 'Awaiting payment' | 'Confirmed' | 'In progress' | 'Completed' | 'Cancelled' | 'Declined' | 'Expired';
export type OwnerBooking = {
  totalXaf?: number;
  renterPhotoUrl?: string | null;
  id: string; vehicle: typeof MOCK_HOME_VEHICLES[number]; renter: string; conversationId: string;
  pickup: string; returnAt: string; days: number; status: OwnerBookingStatus;
  pickupType: string; location: string; payment: string;
  fulfillment?: 'pickup' | 'delivery';
  handoverCoordinate?: Coordinate;
  drivingOption?: 'selfDrive' | 'chauffeur';
  message?: string;
};
// UI fixtures; dates, handover pins and payment states are not connected to live bookings. Pins represent the sample Bonapriso pickup area, not a renter location report.
export const MOCK_OWNER_BOOKINGS: OwnerBooking[] = [
  { id: 'GR1025', vehicle: MOCK_HOME_VEHICLES[1], renter: 'Alex M.', conversationId: 'owner-chat-renter-alex', pickup: '2026-10-10T09:00:00', returnAt: '2026-10-12T09:00:00', days: 2, status: 'Requested', fulfillment: 'pickup', drivingOption: 'selfDrive', handoverCoordinate: { latitude: 4.0205, longitude: 9.6995 }, pickupType: 'Owner pickup', location: 'Bonapriso, Douala', payment: 'Awaiting confirmation' },
  { id: 'GR1024', vehicle: MOCK_HOME_VEHICLES[2], renter: 'Chris T.', conversationId: 'owner-chat-renter-chris', pickup: '2026-10-07T10:00:00', returnAt: '2026-10-10T10:00:00', days: 3, status: 'Confirmed', fulfillment: 'pickup', drivingOption: 'selfDrive', handoverCoordinate: { latitude: 4.0205, longitude: 9.6995 }, pickupType: 'Owner pickup', location: 'Bonapriso, Douala', payment: 'Paid' },
  { id: 'GR1023', vehicle: MOCK_HOME_VEHICLES[3], renter: 'Danielle N.', conversationId: 'owner-chat-renter-danielle', pickup: '2026-10-01T10:00:00', returnAt: '2026-10-05T10:00:00', days: 4, status: 'In progress', fulfillment: 'pickup', drivingOption: 'selfDrive', handoverCoordinate: { latitude: 4.0205, longitude: 9.6995 }, pickupType: 'Owner pickup', location: 'Bonapriso, Douala', payment: 'Paid' },
  { id: 'GR1022', vehicle: MOCK_HOME_VEHICLES[0], renter: 'Jordan K.', conversationId: 'owner-chat-renter-jordan', pickup: '2026-09-26T10:00:00', returnAt: '2026-09-29T10:00:00', days: 3, status: 'Completed', fulfillment: 'pickup', drivingOption: 'selfDrive', handoverCoordinate: { latitude: 4.0205, longitude: 9.6995 }, pickupType: 'Owner pickup', location: 'Bonapriso, Douala', payment: 'Paid' },
  { id: 'GR1021', vehicle: MOCK_HOME_VEHICLES[1], renter: 'Alex M.', conversationId: 'owner-chat-renter-alex', pickup: '2026-09-20T09:00:00', returnAt: '2026-09-22T09:00:00', days: 2, status: 'Cancelled', fulfillment: 'pickup', drivingOption: 'selfDrive', handoverCoordinate: { latitude: 4.0205, longitude: 9.6995 }, pickupType: 'Owner pickup', location: 'Bonapriso, Douala', payment: 'No payment collected' },
];
