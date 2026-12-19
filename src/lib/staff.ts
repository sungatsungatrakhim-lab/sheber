"use client";

// Роль сотрудника и его права (ТЗ v3, раздел 14). Сервер проверяет права сам —
// здесь они нужны только чтобы показать человеку его вкладки.

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useStore } from "./store";

export type StaffRole = "owner" | "admin" | "moderator";
export type Perm =
  | "moderation" | "reports" | "users" | "block" | "violations" | "passwords" | "help" | "promo"
  | "tariffs" | "constructor" | "stats" | "finance" | "audit" | "team"
  | "support" | "orders" | "catalog" | "notify";

export const ALL_PERMS: Perm[] = [
  "moderation", "reports", "users", "block", "violations", "passwords", "help", "promo",
  "tariffs", "constructor", "stats", "finance", "audit", "team",
  "support", "orders", "catalog", "notify",
];

// Права по умолчанию при назначении роли (владелец потом меняет галочками)
export const ROLE_PRESETS: Record<Exclude<StaffRole, "owner">, Perm[]> = {
  moderator: ["moderation", "reports", "users", "block", "violations", "support"],
  admin: ["moderation", "reports", "users", "block", "violations", "support", "orders", "passwords", "help", "promo", "tariffs", "constructor", "notify", "stats", "audit"],
};

export type Staff = { role: StaffRole | null; perms: Perm[]; suspended: boolean };

export function useStaff() {
  const { profile, ready } = useStore();
  const [staff, setStaff] = useState<Staff | null>(null);
  useEffect(() => {
    if (!ready || !profile.id) return;
    let alive = true;
    supabase.rpc("my_staff").then(({ data }) => {
      if (!alive) return;
      const d = (data ?? {}) as Partial<Staff>;
      // база ещё без ролей — считаем старого админа владельцем
      if (!data && profile.isAdmin) return setStaff({ role: "owner", perms: ALL_PERMS, suspended: false });
      setStaff({ role: (d.role ?? null) as StaffRole | null, perms: (d.perms ?? []) as Perm[], suspended: !!d.suspended });
    });
    return () => {
      alive = false;
    };
  }, [ready, profile.id, profile.isAdmin]);
  const can = (p: Perm) => !!staff && !staff.suspended && (staff.role === "owner" || staff.perms.includes(p));
  return { staff, can };
}
