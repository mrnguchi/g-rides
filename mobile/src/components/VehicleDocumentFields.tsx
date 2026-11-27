import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { VehicleDocument } from '../types/vehicle';
import { colors, fonts } from '../theme';
import { AppIcon } from './AppIcon';

export const VEHICLE_DOCUMENT_FIELDS = [
  { kind: 'registration', label: 'Carte grise' },
  { kind: 'insurance', label: 'Insurance certificate' },
  { kind: 'roadworthiness', label: 'Visite technique' },
] as const;
export async function selectVehicleDocument(kind: VehicleDocument['kind'], name: string, source: 'photo' | 'file'): Promise<VehicleDocument | undefined> {
  let uri: string, fileName: string, size: number | undefined, mime: string | undefined;
  if (source === 'photo') {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (result.canceled) return;
    const asset = result.assets[0];
    uri = asset.uri; fileName = asset.fileName ?? 'Document photo.jpg'; size = asset.fileSize; mime = asset.mimeType ?? 'image/jpeg';
  } else {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], multiple: false, copyToCacheDirectory: true });
    if (result.canceled) return;
    const asset = result.assets[0];
    uri = asset.uri; fileName = asset.name; size = asset.size; mime = asset.mimeType;
    if (!mime) mime = fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : undefined;
  }
  if (!mime || !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mime)) throw new Error('Choose a PDF, JPEG, PNG or WebP file.');
  if (!size || size > 10 * 1024 * 1024) throw new Error('Choose a non-empty file up to 10 MB with a readable size.');
  return { id: `document-${kind}-${Date.now()}`, kind, name, status: 'pending', uri, fileName, sizeBytes: size, mimeType: mime };
}
export function VehicleDocumentFields({ documents, onPick, onRemove, busy, includeIdentity = false }: {
  documents: readonly VehicleDocument[]; busy: boolean; includeIdentity?: boolean;
  onPick: (kind: VehicleDocument['kind'], label: string, source: 'photo' | 'file') => void;
  onRemove: (id: string) => void;
}) {
  const fields = [...VEHICLE_DOCUMENT_FIELDS, ...(includeIdentity ? [{ kind: 'other' as const, label: 'National ID or passport' }] : [])];
  return <View>
    <Text style={s.hint}>JPEG, PNG or WebP photos, or PDFs with up to 4 pages. Up to 10 MB each.</Text>
    {fields.map(field => {
      const files = documents.filter(item => item.kind === field.kind);
      return <View key={field.kind} style={s.card}>
        <Text style={s.title}>{field.label}</Text>
        {files.map(file => <View key={file.id} style={s.file}>
          {file.mimeType === 'application/pdf' || file.fileName?.toLowerCase().endsWith('.pdf')
            ? <Image source={require('../../assets/images/pdf-icon.png')} style={s.icon} resizeMode="contain" />
            : file.uri ? <Image source={{ uri: file.uri }} style={s.thumbnail} /> : <AppIcon name="documents" size={28} color={colors.primaryBrandBlue} />}
          <View style={s.copy}><Text numberOfLines={2} style={s.fileName}>{file.fileName ?? file.name}</Text><Text style={s.hint}>{file.sizeBytes ? `${(file.sizeBytes / 1024 / 1024).toFixed(1)} MB · ` : ''}{file.status === 'pending' ? 'Selected' : file.status}</Text></View>
          <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={`Remove ${file.name}`} onPress={() => onRemove(file.id)} style={s.remove}><AppIcon name="close" size={20} color={colors.textSecondary} /></Pressable>
        </View>)}
        <View style={s.actions}>{(['photo', 'file'] as const).map(source => <Pressable key={source} disabled={busy} accessibilityRole="button" accessibilityLabel={`${files.length ? 'Replace' : 'Add'} ${field.label} from ${source === 'photo' ? 'photos' : 'files'}`} onPress={() => onPick(field.kind, field.label, source)} style={[s.button, busy && { opacity: 0.5 }]}><AppIcon name={source === 'photo' ? 'plus' : 'documents'} size={18} color={colors.primaryBrandBlue} /><Text style={s.link}>{source === 'photo' ? 'Photo' : 'PDF / file'}</Text></Pressable>)}</View>
      </View>;
    })}
  </View>;
}
const s = StyleSheet.create({
  card: { padding: 16, marginTop: 12, borderRadius: 18, backgroundColor: colors.backgroundLight }, title: { fontFamily: fonts.semiBold, color: colors.primaryDark, fontSize: 15 },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 19, color: colors.textSecondary }, file: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }, copy: { flex: 1 },
  fileName: { fontFamily: fonts.medium, fontSize: 13, color: colors.primaryDark }, icon: { width: 32, height: 38 }, thumbnail: { width: 40, height: 40, borderRadius: 8 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.white }, link: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.primaryBrandBlue },
});
