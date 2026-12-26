"use client";

import type { ReactNode } from "react";
import { CalendarClock, FileSpreadsheet, LayoutDashboard, ScanBarcode } from "lucide-react";

import { RoleGuard } from "@/components/shared/RoleGuard";
import type { NavItem } from "@/components/shared/Sidebar";
import { ROLES } from "@/lib/constants";

const LECTURER_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/lecturer", icon: LayoutDashboard },
  { label: "Sessions", href: "/lecturer/sessions", icon: CalendarClock },
  { label: "Scan", href: "/lecturer/scan", icon: ScanBarcode },
  { label: "Reports", href: "/lecturer/reports", icon: FileSpreadsheet },
];

export default function LecturerLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allowedRole={ROLES.LECTURER} navItems={LECTURER_NAV_ITEMS}>
      {children}
    </RoleGuard>
  );
}
