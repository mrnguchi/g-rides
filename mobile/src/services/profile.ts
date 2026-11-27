import { authenticatedRequest, type AuthUser } from "./auth";
import { File } from "expo-file-system";

export type Language = "en" | "fr";
export type NotificationKey =
  | "bookings"
  | "reminders"
  | "payments"
  | "services"
  | "messages"
  | "vehicleDocuments";
export type UserProfile = AuthUser & {
  photoUrl: string | null;
  language: Language;
  identityStatus: "not_submitted";
  notifications: Record<NotificationKey, boolean>;
  owner: { displayName: string; city: string; introduction: string };
};
export type ProfileUpdate = {
  fullName?: string;
  language?: Language;
  notifications?: Partial<UserProfile["notifications"]>;
};
export const getProfile = () =>
  authenticatedRequest<UserProfile>("me", undefined, { resource: "profile" });
export const updateProfile = (input: ProfileUpdate) =>
  authenticatedRequest<UserProfile>("me", input, {
    resource: "profile",
    method: "PATCH",
  });
export const updateOwnerProfile = (input: UserProfile["owner"]) =>
  authenticatedRequest<UserProfile>("owner", input, {
    resource: "profile",
    method: "PATCH",
  });
export const removeProfilePhoto = () =>
  authenticatedRequest<UserProfile>("photo", undefined, {
    resource: "profile",
    method: "DELETE",
  });
export function uploadProfilePhoto(asset: {
  uri: string;
  mimeType?: string;
  fileName?: string | null;
}) {
  const form = new FormData();
  const file = new File(asset.uri);
  if (!file.exists || file.size === 0) {
    throw new Error(
      "This photo is no longer available. Please select it again.",
    );
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a photo up to 5 MB.");
  }
  // Expo's fetch encoder reads File.bytes(); a URI descriptor is not an uploadable Blob.
  form.append("photo", file);
  return authenticatedRequest<UserProfile>("photo", undefined, {
    resource: "profile",
    method: "POST",
    form,
    timeoutMs: 60000,
  });
}
