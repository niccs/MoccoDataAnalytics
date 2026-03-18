import { useEffect } from "react";
import { PERSONAS } from "../stores/personas.ts";
import { usePersonaStore } from "../stores/personaStore.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";

export function SalesManagerDashboard() {
  const persona = PERSONAS.SM;
  const setRole = usePersonaStore((s) => s.setRole);

  useEffect(() => {
    setRole("SM");
  }, [setRole]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">{persona.name}</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{persona.role} — {persona.territory}</p>
      </div>

      {/* Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sales Manager Overview</CardTitle>
          <p className="text-xs text-zinc-400 mt-0.5">FEAT-13 — coming soon</p>
        </CardHeader>
        <CardContent className="py-12 flex flex-col items-center justify-center gap-4 text-center">
          <div className={`w-16 h-16 rounded-full ${persona.avatarColor} flex items-center justify-center text-white font-bold text-2xl`}>
            {persona.initials}
          </div>
          <div>
            <p className="font-semibold text-zinc-800 text-lg">{persona.fullName}</p>
            <p className="text-sm text-zinc-500">{persona.roleLabel} · {persona.territory}</p>
          </div>
          <p className="text-sm text-zinc-400 max-w-md mt-2">
            The Sales Manager dashboard will show team pipeline, quota attainment across reps,
            and territory-level rollups. Spec in progress — see FEAT-13.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
