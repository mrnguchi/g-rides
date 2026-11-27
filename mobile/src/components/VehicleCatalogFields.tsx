import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { VehicleDropdown } from './VehicleDropdown';
import { colors, fonts } from '../theme';
import { brandModels, catalogBrands, catalogImage, catalogModel, modelYears, validCatalogSelection, vehiclePlaceholder, type CatalogSelection } from '../utils/vehicleCatalog';

export function VehicleCatalogFields({ value, onChange, disabled = false }: {
  value: CatalogSelection;
  onChange: (value: CatalogSelection) => void;
  disabled?: boolean;
}) {
  const selected = catalogModel(value.catalogModelId);
  const brand = value.catalogBrand ?? selected?.brand ?? '';
  const [open, setOpen] = useState<string>();
  const models = brandModels(brand);
  const choose = (next: CatalogSelection) => { onChange(next); setOpen(undefined); };
  const toggle = (field: string) => setOpen(current => current === field ? undefined : field);
  const complete = validCatalogSelection(value);
  const image = catalogImage(value.catalogModelId, value.modelYear);

  return <View>
    <VehicleDropdown label="Brand" value={brand} options={catalogBrands} disabled={disabled} open={open === 'brand'} onToggle={() => toggle('brand')}
      onSelect={next => choose({ catalogBrand: next })} />
    <VehicleDropdown label="Model" value={selected?.model ?? ''} options={models.map(row => row.model)} disabled={disabled || !brand} open={open === 'model'} onToggle={() => toggle('model')}
      onSelect={model => choose({ catalogBrand: brand, catalogModelId: models.find(row => row.model === model)?.id })} />
    <VehicleDropdown label="Year" value={value.modelYear ? String(value.modelYear) : ''} options={modelYears(value.catalogModelId).map(String)} disabled={disabled || !selected} open={open === 'year'} onToggle={() => toggle('year')}
      onSelect={year => choose({ catalogBrand: brand, catalogModelId: value.catalogModelId, modelYear: Number(year) })} />
    {selected && <Text style={styles.hint}>Listed years: {selected.fromYear}–{selected.toYear}. Choose the year on your registration.</Text>}
    {complete && selected && <View style={styles.preview}>
      <Image source={image ?? vehiclePlaceholder} resizeMode="contain" style={styles.image} />
      <View style={styles.copy}>
        <Text style={styles.title}>{selected.brand} {selected.model}</Text>
        <Text style={styles.hint}>{value.modelYear} · Card image</Text>
        {!image && <Text style={styles.hint}>Dedicated image coming soon.</Text>}
      </View>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.textSecondary, marginTop: 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, marginTop: 18, borderRadius: 18, backgroundColor: colors.backgroundLight },
  image: { width: 105, height: 80 },
  copy: { flex: 1 },
  title: { fontFamily: fonts.semiBold, color: colors.primaryDark, fontSize: 15 },
});
