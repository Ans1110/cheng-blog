"use client";

import ThemeToggle from "@/components/ui/theme-toggle";
import useAdminAuth from "@/hooks/useAdminAuth";
import {
  BookOpen,
  Brain,
  Camera,
  Clapperboard,
  FileText,
  Heart,
  Folder,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessagesSquare,
  Video,
  X,
} from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Separator } from "@radix-ui/react-separator";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const sidebarLinks = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/posts", label: "Posts", icon: FileText },
  { href: "/admin/notes", label: "Notes", icon: BookOpen },
  { href: "/admin/projects", label: "Projects", icon: Folder },
  { href: "/admin/learning", label: "Learning", icon: Brain },
  { href: "/admin/daily", label: "Daily", icon: Camera },
  { href: "/admin/films", label: "Film Reviews", icon: Clapperboard },
  { href: "/admin/board", label: "Message Board", icon: MessagesSquare },
  { href: "/admin/ive", label: "IVE Archive", icon: Video },
  { href: "/admin/interests", label: "Interests", icon: Heart },
];

export function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated, isLoading, logout } = useAdminAuth(
    pathname !== "/admin/login"
  );

  if (isLoading && pathname !== "/admin/login") {
    return (
      <div className="min-h-screen flex-1 flex items-center justify-center p-8 overflow-auto bg-background">
        <Loader2 className="size-4 animate-spin" />
        <p className="ml-2">Loading...</p>
      </div>
    );
  }

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  // hook will redirect
  if (!isAuthenticated) {
    return null;
  }

  const active = activeLink(pathname);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar: beside the page from md up */}
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-muted/30 md:flex">
        <SidebarContent active={active} onLogout={logout} />
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phones: a row with the current section and a menu that opens the sidebar as a drawer */}
        <MobileBar active={active} onLogout={logout} />
        {/* overflow-x-clip, not overflow-auto: a scroll box here would stop sticky toolbars from following the window scroll. */}
        <main className="min-w-0 overflow-x-clip bg-background p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

/** The link for the current page: exact for the dashboard, by prefix for everything else. */
function activeLink(pathname: string) {
  return (
    sidebarLinks.find((l) => (l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href))) ??
    // Category pages belong to Notes.
    (pathname.startsWith("/admin/categories") ? sidebarLinks.find((l) => l.href === "/admin/notes") : undefined)
  );
}

type NavLink = (typeof sidebarLinks)[number];

function SidebarContent({
  active,
  onLogout,
  onNavigate,
}: {
  active?: NavLink;
  onLogout: () => void;
  /** Called after a link is chosen (closes the drawer on phones). */
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between p-4">
        <Link
          href="/admin"
          onClick={onNavigate}
          className="bg-linear-to-r from-primary to-primary/60 bg-clip-text text-xl font-bold text-transparent"
        >
          Admin
        </Link>
        <ThemeToggle />
      </div>
      <Separator />
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {sidebarLinks.map((link) => {
          const on = active?.href === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-2.5 rounded-md px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on ? "bg-primary/10 font-medium text-primary" : "text-foreground/80 hover:bg-muted hover:text-foreground",
              )}
            >
              <link.icon className="size-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>
      <Separator />
      <div className="space-y-1 p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex h-10 items-center gap-2.5 rounded-md px-3 text-sm text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
        >
          <Home className="size-4" />
          View Site
        </Link>
        <Button
          variant="ghost"
          className="h-10 w-full justify-start gap-2.5 px-3 font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onLogout}
        >
          <LogOut className="size-4" />
          Logout
        </Button>
      </div>
    </>
  );
}

function MobileBar({ active, onLogout }: { active?: NavLink; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const Icon = active?.icon ?? LayoutDashboard;
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2 border-b bg-muted/30 px-2 py-2 md:hidden">
        <DialogPrimitive.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label="Open admin menu">
            <Menu className="size-5" />
          </Button>
        </DialogPrimitive.Trigger>
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon className="size-4 text-muted-foreground" />
          {active?.label ?? "Admin"}
        </span>
      </div>

      <DialogPrimitive.Portal>
        {/* Above the site header's own phone menu (z-60). */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-[65] bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 md:hidden" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-[66] flex w-72 max-w-[85vw] flex-col border-r bg-background shadow-xl outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left md:hidden">
          <DialogPrimitive.Title className="sr-only">Admin menu</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Go to another admin section</DialogPrimitive.Description>
          <SidebarContent active={active} onLogout={onLogout} onNavigate={() => setOpen(false)} />
          <DialogPrimitive.Close asChild>
            <Button variant="ghost" size="icon" aria-label="Close menu" className="absolute top-3 right-14">
              <X className="size-5" />
            </Button>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
