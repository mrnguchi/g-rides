import type { ImageSourcePropType } from 'react-native';

import type { Coordinate } from './location';
import type { CarSpecId } from '../constants/carSpecs';

export type { Coordinate } from './location';

export type VehicleCategory = 'Luxury' | 'SUVs' | 'Sedans' | 'Cars';

export type VehicleCategoryFilter = 'All Cars' | Exclude<VehicleCategory, 'Cars'>;

export type Vehicle = {
  rentalTerms?: {
    depositXaf: number;
    pickupLocation: string;
    deliveryFeeXaf?: number;
    chauffeurFeePerDayXaf?: number;
  };
  ownerPhotos?: ImageSourcePropType[];
  description?: string;
  transmission?: 'Automatic' | 'Manual';
  fuelType?: 'Petrol' | 'Diesel' | 'Hybrid' | 'Electric';
  airConditioning?: boolean;
  doors?: number;
  drivetrain?: 'FWD' | 'RWD' | 'AWD' | '4WD';
  features?: Partial<Record<Exclude<CarSpecId, 'transmission' | 'fuelType' | 'seats' | 'doors' | 'drivetrain' | 'airConditioning'>, boolean>>;
  seats?: number;
  available: boolean;
  brand: string;
  category: VehicleCategory;
  coordinate: Coordinate;
  distanceKm: number;
  id: string;
  image: ImageSourcePropType;
  markerImage: ImageSourcePropType;
  model: string;
  modelYear?: number;
  pricePerDayXaf: number;
  rating: number;
};
