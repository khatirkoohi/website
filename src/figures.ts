// Which dust object each page's figure shows, and the kind of box it sits in (Home's square box, the 4:3 figure box
// of the other pages, or the CV's full-width band). The pages render these; the dust field builds them ahead of time.
import type { ObjName } from "./scripts/dust/core";

export type Box = "home" | "fig" | "band";

export const FIGURES = {
  home: { name: "bloom", box: "home" },
  work: { name: "ribbons", box: "fig" },
  writing: { name: "shell", box: "fig" },
  cv: { name: "strip", box: "band" },
  contact: { name: "petals", box: "fig" },
} as const satisfies Record<string, { name: ObjName; box: Box }>;
