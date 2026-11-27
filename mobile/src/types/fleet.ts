import type { Vehicle } from './map';
import type { VehicleDocument } from './vehicle';

export type FleetStatus = 'Available' | 'Reserved' | 'Unavailable' | 'Rented' | 'Maintenance' | 'Pending verification' | 'Upload incomplete';
export type FleetItem = {
  submission?: import('../services/ownerVehicles').OwnerVehicle;
  pickup?: import('../components/VehicleLocationPicker').VehiclePickup;
  mileageKm?: number;
  catalogModelId?: string;
  modelYear?: number;
  id: string; name: string; year?: string; image?: Vehicle['image']; dailyRate?: number;
  transmission: string; category: string; seats?: number; rating?: number; status: FleetStatus;
  bookings: number; earnings: number; registration?: string;
  description?: string; fuelType?: string; airConditioning?: boolean;
  documents?: readonly VehicleDocument[];
  ownerPhotos?: Vehicle['ownerPhotos'];
  doors?: number;
  drivetrain?: Vehicle['drivetrain'];
  features?: Vehicle['features'];
};
export type FleetEdits = Pick<FleetItem, 'dailyRate' | 'transmission' | 'seats' | 'fuelType' | 'airConditioning' | 'status' | 'doors' | 'drivetrain' | 'features' | 'documents' | 'catalogModelId' | 'modelYear' | 'year' | 'image'> & { name?: string; registration?: string; category?: string; mileageKm?: number; pickup?: FleetItem['pickup'] };
