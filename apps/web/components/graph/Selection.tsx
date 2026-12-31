import type { GraphData } from "../../lib/graph/model";
import { neighbours } from "../../lib/graph/queries";

export function Selection({ data, selected, onSelect, demo = false }: { data: GraphData; selected: string[]; onSelect: (ids: string[]) => void; demo?: boolean }) {
  const list = (title: string, ids: string[]) => (
    <>
      <h3 className="mt-2 text-muted">{title} ({ids.length})</h3>
      {ids.map((id) => <button key={id} className="block w-full truncate !border-0 !py-0.5 text-left" onClick={() => onSelect([id])}>{id}</button>)}
    </>
  );
  return (
    <section aria-label="Selection" className="max-h-1/2 overflow-auto border-b border-line p-3 font-mono text-[11px]">
      {demo && <p className="text-[#ffad45]">DEMO DATA</p>}
      {selected.length === 1 ? (
        <>
          <h2 className="break-all text-accent">{selected[0]}</h2>
          {list("Imported by", neighbours(data, selected[0]!).incoming)}
          {list("Imports", neighbours(data, selected[0]!).outgoing)}
        </>
      ) : list("Selected files", selected)}
    </section>
  );
}
