export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export const ROLES = {
  ADMIN: "admin",
  LECTURER: "lecturer",
  STUDENT: "student",
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const ROUTES = {
  LOGIN: "/login",
  ADMIN: "/admin",
  LECTURER: "/lecturer",
  STUDENT: "/student",
} as const;

export const ROLE_HOME_ROUTE: Record<UserRole, string> = {
  admin: ROUTES.ADMIN,
  lecturer: ROUTES.LECTURER,
  student: ROUTES.STUDENT,
};
