"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { InstallAppButton } from "@/components/shared/InstallAppButton";
import { Sidebar, type NavItem } from "@/components/shared/Sidebar";
import { Skeleton } from "@/components/shared/Skeleton";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";
import { ROLE_HOME_ROUTE, ROUTES, type UserRole } from "@/lib/constants";

export interface RoleGuardProps {
  allowedRole: UserRole;
  navItems: NavItem[];
  children: ReactNode;
}

export function RoleGuard({ allowedRole, navItems, children }: RoleGuardProps) {
  const router = useRouter();
  const { user, role, loading, signOut } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user || !role) {
      router.replace(ROUTES.LOGIN);
      return;
    }
    if (role !== allowedRole) {
      router.replace(ROLE_HOME_ROUTE[role]);
    }
  }, [loading, user, role, allowedRole, router]);

  async function handleSignOut(): Promise<void> {
    await signOut();
    router.replace(ROUTES.LOGIN);
  }

  if (loading || !user || role !== allowedRole) {
    return (
      <div className="flex h-screen bg-background">
        <div className="hidden w-60 border-r border-border bg-card p-4 md:block">
          <Skeleton className="h-8 w-32" />
          <div className="mt-6 space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
        <main className="flex-1 p-6">
          <Skeleton className="h-8 w-48" />
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        </main>
      </div>
    );
  }

  const displayName = user.displayName || user.email?.split("@")[0] || "User";

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        items={navItems}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        userName={displayName}
        roleLabel={allowedRole}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar (Desktop + Mobile) */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="ScanMark" className="h-6 w-6" />
            <span className="text-sm font-semibold text-navy dark:text-foreground">ScanMark</span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <InstallAppButton />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm text-slate-600 transition-colors hover:bg-muted hover:text-foreground dark:text-slate-300"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 pb-20 md:p-6 md:pb-6">{children}</main>
      </div>
    </div>
  );
}
