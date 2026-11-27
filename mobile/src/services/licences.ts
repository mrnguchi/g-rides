import { File } from "expo-file-system";
import { authenticatedRequest } from "./auth";

export type LicenceStatus =
  "not_submitted" | "under_review" | "approved" | "rejected" | "expired";
export type LicenceSide = "front" | "back" | "pdf";
export type LicenceAsset = { uri: string; name: string; size: number };
export type Licence = {
  status: LicenceStatus;
  submission: null | {
    id: string;
    submittedAt: string;
    reviewedAt: string | null;
    rejectionReason: string | null;
    expiresOn: string | null;
    files: { id: string; side: LicenceSide; mimeType: string; size: number }[];
  };
};

export const licenceLabels: Record<LicenceStatus, string> = {
  not_submitted: "Not submitted",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Needs attention",
  expired: "Expired",
};
export const getLicence = () =>
  authenticatedRequest<Licence>("me", undefined, { resource: "licences" });
export const getLicenceAccess = (id: string) =>
  authenticatedRequest<{ url: string; expiresIn: number }>(
    `files/${encodeURIComponent(id)}/access`,
    undefined,
    { resource: "licences" },
  );

export function licenceAsset(uri: string, name: string): LicenceAsset {
  const file = new File(uri);
  if (!file.exists || !file.size)
    throw new Error(
      "This file is no longer available. Please select it again.",
    );
  if (file.size > 10 * 1024 * 1024)
    throw new Error("Choose a file up to 10 MB.");
  return { uri, name, size: file.size };
}

export function submitLicence(
  assets: Partial<Record<LicenceSide, LicenceAsset>>,
) {
  if (
    !(assets.pdf && !assets.front && !assets.back) &&
    !(assets.front && assets.back && !assets.pdf)
  )
    throw new Error(
      "Upload front and back photos, or one PDF containing both sides.",
    );
  const form = new FormData();
  for (const side of ["front", "back", "pdf"] as const) {
    const asset = assets[side];
    if (asset) {
      licenceAsset(asset.uri, asset.name);
      // Expo SDK 57 requires a real File, not a React Native URI descriptor.
      form.append(side, new File(asset.uri));
    }
  }
  return authenticatedRequest<Licence>("me", undefined, {
    resource: "licences",
    method: "POST",
    form,
    timeoutMs: 90000,
  });
}
