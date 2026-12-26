"use client";

import type { ReactNode } from "react";
import { Barcode, ClipboardList, LayoutDashboard } from "lucide-react";

import { RoleGuard } from "@/components/shared/RoleGuard";
import type { NavItem } from "@/components/shared/Sidebar";
import { ROLES } from "@/lib/constants";

const STUDENT_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/student", icon: LayoutDashboard },
  { label: "My Barcode", href: "/student/barcode", icon: Barcode },
  { label: "Attendance", href: "/student/attendance", icon: ClipboardList },
];

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allowedRole={ROLES.STUDENT} navItems={STUDENT_NAV_ITEMS}>
      {children}
    </RoleGuard>
  );
}
