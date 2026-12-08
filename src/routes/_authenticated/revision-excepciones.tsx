import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCatalogo, useSemana, semanaPorDefecto } from "@/lib/datos";
import { SelectorSemana } from "@/components/SelectorSemana";
import { DIAS_LARGOS, etiquetaAusencia, hhmm } from "@/lib/reglas";

export const Route = createFileRoute("/_authenticated/revision-excepciones")({
  head: () => ({ meta: [{ title: "Revisión de excepciones — La Fiambrería" }, { name: "description", content: "Horas extra con motivo, refuerzos, franjas sin cubrir, ajustes, ausencias e intercambios de la semana." }, { property: "og:title", content: "Revisión de excepciones — La Fiambrería" }, { property: "og:description", content: "Todo lo que se salió de la norma en la semana." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Excepciones,
});

type Fila = { tipo: string; tono: "alerta" | "destructive" | "success" | "muted"; quien: string; cuando: string; detalle: string };

function Excepciones() {
  const cat = useCatalogo();
  const [sel, setSel] = useState<string | undefined>();
  const semanaId = sel ?? semanaPorDefecto(cat.data?.semanas ?? []);
  const sem = useSemana(semanaId);
  const extra = useQuery({
    queryKey: ["excepciones", semanaId],
    enabled: !!semanaId,
    queryFn: async () => {
      const [aj, au, it] = await Promise.all([
        supabase.from("ajuste").select("*").eq("semana_id", semanaId!),
        supabase.from("ausencia").select("*").eq("semana_id", semanaId!).neq("estado", "pendiente"),
        supabase.from("intercambio").select("*").eq("semana_id", semanaId!).neq("estado", "pendiente"),
      ]);
      return { ajustes: aj.data ?? [], ausencias: au.data ?? [], intercambios: it.data ?? [] };
    },
  });
  const [filtro, setFiltro] = useState("todas");
  if (cat.isLoading || sem.isLoading || extra.isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  const c = cat.data!;
  const ali = (id: string) => c.personas.find((p) => p.id === id)?.alias ?? id;
  const loc = (id: string) => c.locales.find((l) => l.id === id)?.nombre ?? id;
  const pue = (id: string) => c.puestos.find((p) => p.id === id)?.nombre ?? id;
  const franjas = sem.data?.franjas ?? [];
  const turnos = sem.data?.turnos ?? [];
  const fDesc = (fid: string | null | undefined) => {
    const f = franjas.find((x) => x.id === fid);
    return f ? `${DIAS_LARGOS[f.dia]} ${hhmm(f.inicio)}–${hhmm(f.fin)} · ${loc(f.local_id)} · ${f.etiqueta ?? pue(f.puesto_id)}` : "—";
  };
  const tDesc = (tid: string | null) => fDesc(turnos.find((t) => t.id === tid)?.franja_id);

  const filas: Fila[] = [];
  for (const t of turnos) if (t.motivo_extra) filas.push({ tipo: "Horas extra con motivo", tono: "destructive", quien: ali(t.persona_id), cuando: fDesc(t.franja_id), detalle: t.motivo_extra });
  for (const f of franjas) {
    const asig = turnos.filter((t) => t.franja_id === f.id);
    if (asig.length < f.cobertura_minima) filas.push({ tipo: "Sin cubrir", tono: "destructive", quien: "—", cuando: fDesc(f.id), detalle: `${asig.length} de ${f.cobertura_minima} personas mínimas` });
    if (asig.length > f.cobertura_minima) filas.push({ tipo: "Refuerzo", tono: "alerta", quien: asig.slice(f.cobertura_minima).map((t) => ali(t.persona_id)).join(", "), cuando: fDesc(f.id), detalle: `${asig.length} asignadas para un mínimo de ${f.cobertura_minima}` });
  }
  for (const a of extra.data!.ajustes) filas.push({ tipo: "Ajuste tras cierre", tono: "alerta", quien: ali(turnos.find((t) => t.id === a.turno_id)?.persona_id ?? ""), cuando: tDesc(a.turno_id), detalle: `${a.horas > 0 ? "+" : ""}${a.horas} h · ${a.motivo}` });
  for (const a of extra.data!.ausencias) filas.push({ tipo: a.estado === "aprobada" ? "Ausencia aprobada" : "Ausencia rechazada", tono: a.estado === "aprobada" ? "success" : "muted", quien: ali(a.persona_id), cuando: etiquetaAusencia(a.semana_id, a.dia, a.franja), detalle: a.motivo_rechazo ?? a.motivo });
  for (const i of extra.data!.intercambios) filas.push({ tipo: i.estado === "aprobado" ? "Intercambio aprobado" : "Intercambio rechazado", tono: i.estado === "aprobado" ? "success" : "muted", quien: `${ali(i.persona_a)} ⇄ ${ali(i.persona_b)}`, cuando: tDesc(i.turno_a), detalle: i.motivo_rechazo ?? i.nota });

  const tipos = Array.from(new Set(filas.map((f) => f.tipo)));
  const vis = filtro === "todas" ? filas : filas.filter((f) => f.tipo === filtro);
  const color = { alerta: "bg-alerta/20", destructive: "bg-destructive/15 text-destructive", success: "bg-ok/15", muted: "bg-muted" } as const;

  return (
    <div className="space-y-5">
      <h1 className="text-4xl text-primary">Revisión de excepciones</h1>
      <div className="flex flex-wrap items-center gap-3">
        <SelectorSemana semanas={c.semanas} valor={semanaId} onCambio={setSel} />
        <select className="h-9 rounded-md border border-input bg-card px-2 text-sm" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Tipo de excepción">
          <option value="todas">Todas ({filas.length})</option>
          {tipos.map((t) => <option key={t} value={t}>{t} ({filas.filter((f) => f.tipo === t).length})</option>)}
        </select>
      </div>
      <section className="pizarra p-3">
        {vis.length === 0 ? <p className="text-sm text-muted-foreground">Sin excepciones en esta semana.</p> : vis.map((f, i) => (
          <div key={i} className="grid gap-1 border-t border-border py-2 first:border-0 sm:grid-cols-[180px_160px_minmax(0,1fr)]">
            <span className={`w-fit rounded px-2 py-0.5 text-xs font-semibold ${color[f.tono]}`}>{f.tipo}</span>
            <span className="font-semibold">{f.quien}</span>
            <span className="min-w-0 text-sm"><span className="text-muted-foreground">{f.cuando}</span> — {f.detalle}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
