import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useCatalogo, useSemana, semanaPorDefecto, type Franja, type Turno } from "@/lib/datos";
import { SelectorSemana } from "@/components/SelectorSemana";
import { DIAS_LARGOS, horasPagadas } from "@/lib/reglas";

export const Route = createFileRoute("/_authenticated/comparacion-planes")({
  head: () => ({ meta: [{ title: "Comparación de planes — La Fiambrería" }, { name: "description", content: "Compara dos semanas: cobertura, turnos y horas por local y día." }, { property: "og:title", content: "Comparación de planes — La Fiambrería" }, { property: "og:description", content: "Compara dos semanas del planificador." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Comparacion,
});

type Resumen = { franjas: number; minimo: number; asignados: number; huecos: number; horas: number };

function resumir(franjas: Franja[], turnos: Turno[], p: { comida_min: number; comida_desde_h: number }, local: string, dia: number): Resumen {
  const fs = franjas.filter((f) => f.local_id === local && f.dia === dia);
  let r: Resumen = { franjas: fs.length, minimo: 0, asignados: 0, huecos: 0, horas: 0 };
  for (const f of fs) {
    const n = turnos.filter((t) => t.franja_id === f.id).length;
    r = { ...r, minimo: r.minimo + f.cobertura_minima, asignados: r.asignados + n, huecos: r.huecos + Math.max(0, f.cobertura_minima - n), horas: r.horas + n * horasPagadas(f.inicio, f.fin, p) };
  }
  return r;
}

function Delta({ a, b, inverso = false }: { a: number; b: number; inverso?: boolean }) {
  const d = Math.round((b - a) * 100) / 100;
  if (d === 0) return <span className="text-muted-foreground">=</span>;
  const bueno = inverso ? d < 0 : d > 0;
  return <span className={bueno ? "text-ok font-semibold" : "text-peligro font-semibold"}>{d > 0 ? "+" : ""}{d}</span>;
}

function Comparacion() {
  const cat = useCatalogo();
  const semanas = cat.data?.semanas ?? [];
  const [a, setA] = useState<string | undefined>();
  const [b, setB] = useState<string | undefined>();
  const idB = b ?? semanaPorDefecto(semanas);
  const idA = a ?? semanas.find((s) => s.id !== idB)?.id;
  const sa = useSemana(idA);
  const sb = useSemana(idB);
  if (cat.isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (semanas.length < 2) return <p className="text-muted-foreground">Hace falta al menos dos semanas para comparar. Crea una con «Nueva semana» en el Planificador.</p>;
  const p = cat.data!.parametros ?? { comida_min: 30, comida_desde_h: 6 };
  const listo = sa.data && sb.data;
  const total = (d: typeof sa.data) => cat.data!.locales.flatMap((l) => [0, 1, 2, 3, 4, 5, 6].map((dia) => resumir(d!.franjas, d!.turnos, p, l.id, dia)))
    .reduce((x, y) => ({ franjas: x.franjas + y.franjas, minimo: x.minimo + y.minimo, asignados: x.asignados + y.asignados, huecos: x.huecos + y.huecos, horas: x.horas + y.horas }), { franjas: 0, minimo: 0, asignados: 0, huecos: 0, horas: 0 });

  return (
    <div className="space-y-5">
      <h1 className="text-4xl text-primary">Comparación de planes</h1>
      <div className="flex flex-wrap gap-4">
        <div><p className="text-xs font-semibold uppercase">Plan A</p><SelectorSemana semanas={semanas} valor={idA} onCambio={setA} /></div>
        <div><p className="text-xs font-semibold uppercase">Plan B</p><SelectorSemana semanas={semanas} valor={idB} onCambio={setB} /></div>
      </div>
      {!listo ? <p className="text-muted-foreground">Cargando semanas…</p> : (() => {
        const ta = total(sa.data), tb = total(sb.data);
        return (
          <>
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Turnos asignados", "asignados", false], ["Plazas mínimas", "minimo", false], ["Plazas sin cubrir", "huecos", true], ["Horas pagadas", "horas", false]] as const).map(([t, k, inv]) => (
                <div key={k} className="pizarra p-3">
                  <p className="text-xs text-muted-foreground">{t}</p>
                  <p className="text-2xl">{Math.round(ta[k] * 10) / 10} → {Math.round(tb[k] * 10) / 10}</p>
                  <Delta a={ta[k]} b={tb[k]} inverso={inv} />
                </div>
              ))}
            </section>
            {cat.data!.locales.map((l) => (
              <section key={l.id} className="pizarra overflow-x-auto p-3">
                <h2 className="text-2xl">{l.nombre}</h2>
                <table className="w-full min-w-[560px] text-sm">
                  <thead><tr className="text-left text-muted-foreground"><th>Día</th><th>Asignados A → B</th><th>Sin cubrir A → B</th><th>Horas A → B</th><th>Dif. horas</th></tr></thead>
                  <tbody>
                    {[0, 1, 2, 3, 4, 5, 6].map((dia) => {
                      const x = resumir(sa.data!.franjas, sa.data!.turnos, p, l.id, dia);
                      const y = resumir(sb.data!.franjas, sb.data!.turnos, p, l.id, dia);
                      return (
                        <tr key={dia} className="border-t border-border">
                          <td className="py-1">{DIAS_LARGOS[dia]}</td>
                          <td>{x.asignados} → {y.asignados}</td>
                          <td className={y.huecos > 0 ? "text-destructive" : ""}>{x.huecos} → {y.huecos}</td>
                          <td>{x.horas.toFixed(1)} → {y.horas.toFixed(1)}</td>
                          <td><Delta a={x.horas} b={y.horas} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            ))}
          </>
        );
      })()}
    </div>
  );
}
