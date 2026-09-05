import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { USERS } from "@/lib/harvai/data";
import { useHarv } from "@/lib/harvai/store";
import { Button } from "@/components/ui/button";
import { ShieldCheck } from "lucide-react";

function safeNext(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({ next: safeNext(s.next) }),
  head: () => ({
    meta: [
      { title: "Sign in — HarvAI Document Hub" },
      {
        name: "description",
        content:
          "Sign in to HarvAI to access governed document records and to authorize AI assistants to connect to your account.",
      },
      { property: "og:title", content: "Sign in to HarvAI" },
      { property: "og:description", content: "Secure access to the HarvAI governed document lifecycle platform." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const { currentUser, setUserById } = useHarv();
  const [busy, setBusy] = useState(false);

  const selectPersona = async (userId: string) => {
    setBusy(true);
    setUserById(userId);
    await navigate({ to: next as string });
    setBusy(false);
    toast.success("Local workspace ready", { description: `Signed in as ${USERS.find((u) => u.id === userId)?.name}` });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h1 className="text-[15px] font-semibold">HarvAI Document Hub</h1>
            <p className="text-[12px] text-muted-foreground">Choose a local workspace persona</p>
          </div>
        </div>

        <div className="space-y-2">
          {USERS.map((user) => (
            <Button
              key={user.id}
              variant={user.id === currentUser.id ? "default" : "outline"}
              className="h-auto w-full justify-start px-3 py-2 text-left"
              disabled={busy}
              onClick={() => void selectPersona(user.id)}
            >
              <span className="mr-2 flex size-7 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
                {user.initials}
              </span>
              <span>
                <span className="block text-xs font-medium">{user.name}</span>
                <span className="block text-[10px] opacity-70">{user.role}</span>
              </span>
            </Button>
          ))}
        </div>
      </div>
    </main>
  );
}
