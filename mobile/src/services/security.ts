import { authenticatedRequest, type Challenge, type Channel } from "./auth";

export type AccountSession = {
  id: string;
  current: boolean;
  signedInAt: string;
  lastActiveAt: string | null;
};
const resource = "auth/security";
export const getAccountSessions = () =>
  authenticatedRequest<{ sessions: AccountSession[] }>("sessions", undefined, {
    resource,
  });
export const changePassword = (currentPassword: string, newPassword: string) =>
  authenticatedRequest(
    "password",
    { currentPassword, newPassword },
    { resource },
  );
export const revokeSession = (id: string) =>
  authenticatedRequest(`sessions/${encodeURIComponent(id)}`, undefined, {
    resource,
    method: "DELETE",
  });
export const revokeOtherSessions = () =>
  authenticatedRequest("sessions/others", undefined, {
    resource,
    method: "DELETE",
  });
export const requestContactCode = (channel: Channel) =>
  authenticatedRequest<Challenge>("contact/request", { channel }, { resource });
export const verifyContactCode = (challengeId: string, code: string) =>
  authenticatedRequest("contact/verify", { challengeId, code }, { resource });
