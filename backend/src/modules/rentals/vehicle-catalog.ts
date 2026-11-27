import { BadRequestException } from '@nestjs/common';
import { vehicleCatalog } from './vehicle-catalog.generated';

/** Persist stable catalogue identity, never infer it from arbitrary listing titles. */
export function resolveCatalogSelection(id: string | undefined, year: number | undefined) {
  if (id === undefined && year === undefined) return null;
  const model = vehicleCatalog.find(model => model.id === id);
  if (!model || !Number.isInteger(year) || year! < model.fromYear || year! > model.toYear) {
    throw new BadRequestException('Choose a valid vehicle model and year from the catalogue.');
  }
  return { id: model.id, year: year!, title: `${model.brand} ${model.model}` };
}
