"use client";

import type { ReactNode } from "react";
import { BookOpen, CalendarClock, GraduationCap, LayoutDashboard, UserPlus, Users } from "lucide-react";

import { RoleGuard } from "@/components/shared/RoleGuard";
import type { NavItem } from "@/components/shared/Sidebar";
import { ROLES } from "@/lib/constants";

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Students", href: "/admin/students", icon: GraduationCap },
  { label: "Lecturers", href: "/admin/lecturers", icon: Users },
  { label: "Courses", href: "/admin/courses", icon: BookOpen },
  { label: "Enrolments", href: "/admin/enrolments", icon: UserPlus },
  { label: "Sessions", href: "/admin/sessions", icon: CalendarClock },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allowedRole={ROLES.ADMIN} navItems={ADMIN_NAV_ITEMS}>
      {children}
    </RoleGuard>
  );
}
