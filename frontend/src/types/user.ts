import type { UserRole } from "@/lib/constants";

export interface UserProfile {
  uid: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string | null;
}
