import { Link, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV, ROLE_GROUPS } from "@/lib/harvai/nav";
import { useHarv } from "@/lib/harvai/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fmtDateTime } from "@/lib/harvai/logic";

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-4 py-4">
      <span className="flex size-8 items-center justify-center rounded-lg bg-teal text-sidebar-primary-foreground">
        <ShieldCheck className="size-4.5" strokeWidth={2.4} />
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-sidebar-accent-foreground">
          HarvAI
        </span>
        <span className="block text-[10px] uppercase tracking-[0.16em] text-sidebar-foreground/60">
          Document Governance
        </span>
      </span>
    </Link>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useHarv();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search as Record<string, string> });
  const groups = NAV[role];

  return (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 pb-6">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
            {g.label}
          </p>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const queueMatch = item.search?.queue
                ? search.queue === item.search.queue
                : item.search?.tab
                  ? search.tab === item.search.tab
                  : !search.queue && !search.tab;
              const active = pathname === item.to && queueMatch;
              return (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    search={item.search ?? {}}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-sidebar-foreground/85 transition",
                      "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      active && "bg-sidebar-accent text-sidebar-accent-foreground shadow-inner",
                    )}
                  >
                    <item.icon className={cn("size-4 shrink-0", active ? "text-sidebar-primary" : "opacity-70")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Breadcrumbs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const parts = pathname.split("/").filter(Boolean);
  return (
    <div className="hidden items-center gap-1 text-xs text-muted-foreground lg:flex">
      <Link to="/" className="hover:text-foreground">
        HarvAI
      </Link>
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-1">
          <ChevronRight className="size-3" />
          <span className={cn(i === parts.length - 1 && "font-medium text-foreground")}>
            {decodeURIComponent(p).replace(/-/g, " ")}
          </span>
        </span>
      ))}
    </div>
  );
}

function NotificationBell() {
  const { notifications, role, markAllRead } = useHarv();
  const mine = useMemo(
    () => notifications.filter((n) => n.roles.includes(role) || n.roles.length === 0),
    [notifications, role],
  );
  const unread = mine.filter((n) => !n.read).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="size-4.5" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-danger text-[9px] font-bold text-primary-foreground">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={markAllRead}>
            Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {mine.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing new.</p>}
          {mine.map((n) => (
            <Link
              key={n.id}
              to={n.link}
              className={cn("block border-b border-border px-4 py-3 last:border-0 hover:bg-muted/60", !n.read && "bg-info-soft/40")}
            >
              <div className="flex items-start gap-2">
                <span
                  className={cn(
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    n.tone === "danger" && "bg-danger",
                    n.tone === "warning" && "bg-warning",
                    n.tone === "success" && "bg-success",
                    n.tone === "info" && "bg-info",
                  )}
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground">{n.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground/70">{fmtDateTime(n.at)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu() {
  const { currentUser, users, setUserById } = useHarv();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-left transition hover:bg-muted">
          <span className="flex size-7 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-navy-foreground">
            {currentUser.initials}
          </span>
          <span className="hidden leading-tight sm:block">
            <span className="block text-[12.5px] font-medium text-foreground">{currentUser.name}</span>
            <span className="block text-[10.5px] text-muted-foreground">{currentUser.role}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="flex flex-col">
          <span>{currentUser.name}</span>
          <span className="text-xs font-normal text-muted-foreground">{currentUser.title}</span>
          <span className="text-xs font-normal text-muted-foreground">{currentUser.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Switch role (prototype)
        </DropdownMenuLabel>
        <div className="max-h-80 overflow-y-auto">
          {ROLE_GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {g.label}
              </p>
              {g.roles.map((r) => {
                const u = users.find((x) => x.role === r)!;
                return (
                  <DropdownMenuItem
                    key={r}
                    onSelect={() => setUserById(u.id)}
                    className={cn("gap-2", u.id === currentUser.id && "bg-accent")}
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">
                      {u.initials}
                    </span>
                    <span className="flex flex-col">
                      <span className="text-[13px]">{u.name}</span>
                      <span className="text-[11px] text-muted-foreground">{r}</span>
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </div>
          ))}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled className="gap-2">
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-sidebar lg:flex">
        <Logo />
        <SideNav />
        <div className="border-t border-sidebar-border px-4 py-3">
          <p className="flex items-center gap-1.5 text-[10.5px] text-sidebar-foreground/60">
            <Sparkles className="size-3" /> AI assists drafting and insight only. It never approves, signs or publishes.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Logo />
              <SideNav onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <Breadcrumbs />

          <div className="ml-auto flex items-center gap-1.5">
            <Link to="/search" className="hidden md:block">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  readOnly
                  placeholder="Search documents, clients, projects…"
                  className="h-9 w-72 cursor-pointer pl-8 text-[13px]"
                />
              </div>
            </Link>
            <NotificationBell />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Help">
                  <CircleHelp className="size-4.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Workflow guidance and playbooks</TooltipContent>
            </Tooltip>
            <ProfileMenu />
          </div>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
