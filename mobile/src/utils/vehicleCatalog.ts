import { vehicleCatalog } from '../constants/vehicleCatalog.generated';
import { vehicleImages } from '../constants/vehicleImages.generated';

export type CatalogModel = typeof vehicleCatalog[number];
export type CatalogSelection = { catalogModelId?: string; modelYear?: number; catalogBrand?: string };
export const catalogBrands = [...new Set(vehicleCatalog.map(row => row.brand))].sort((a, b) => a.localeCompare(b));
export const catalogModel = (id?: string) => vehicleCatalog.find(row => row.id === id);
export const brandModels = (brand: string) => vehicleCatalog.filter(row => row.brand === brand).sort((a, b) => a.model.localeCompare(b.model, undefined, { numeric: true }));
export const modelYears = (id?: string) => {
  const row = catalogModel(id);
  return row ? Array.from({ length: row.toYear - row.fromYear + 1 }, (_, i) => row.toYear - i) : [];
};
export function validCatalogSelection(selection: CatalogSelection) {
  const row = catalogModel(selection.catalogModelId);
  return !!row && Number.isInteger(selection.modelYear) && selection.modelYear! >= row.fromYear && selection.modelYear! <= row.toYear;
}
export function catalogImage(id?: string, year?: number) {
  // Never choose a nearest year or guess from an owner's uploaded photo.
  return vehicleImages.find(image => image.modelId === id && year !== undefined && year >= image.fromYear && year <= image.toYear)?.image;
}
export const vehiclePlaceholder = require('../../assets/images/vehicle.png');

const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
const brandAliases: Record<string, string> = { benz: 'Mercedes-Benz', mercedes: 'Mercedes-Benz', 'mercedes benz': 'Mercedes-Benz' };
const modelAliases: Record<string, string> = { 'Mercedes-Benz:glk': 'GLK-Class', 'Mercedes-Benz:gle': 'GLE-Class', 'Lexus:rx 400': 'RX 400h', 'Lexus:rx400': 'RX 400h', 'Lexus:rx400h': 'RX 400h' };
/** Safe migration of old form labels; ranges are not mistaken for a selected year. */
export function findCatalogModel(make: string, model: string) {
  const brand = brandAliases[normalise(make)] ?? catalogBrands.find(brand => normalise(brand) === normalise(make));
  const cleanModel = model.trim().replace(/\s+(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}\s*$/, '').trim();
  const canonicalModel = modelAliases[`${brand}:${normalise(cleanModel)}`] ?? cleanModel;
  return vehicleCatalog.find(row => row.brand === brand && normalise(row.model) === normalise(canonicalModel));
}
