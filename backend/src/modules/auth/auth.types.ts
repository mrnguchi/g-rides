import type { users, user_roles } from '../../generated/prisma/client';
export type AuthPrincipal = { userId: string; sessionId: string };
export function publicUser(user: users & { user_roles?: user_roles[] }) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email ?? '',
    phone: user.phone ?? '',
    emailVerified: user.email_verified_at !== null,
    phoneVerified: user.phone_verified_at !== null,
    status: user.status,
    roles: (user.user_roles ?? []).map((membership) => ({
      role: membership.role,
      status: membership.status,
    })),
  };
}
