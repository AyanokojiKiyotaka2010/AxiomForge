import { Language, Parser, type Node } from "web-tree-sitter";
import { measure, type FileMetrics } from "./metrics";
import { callSites, type Site } from "./calls";
import { bindings, symbols, type Binding, type Sym } from "./symbols";

export const SOURCE = /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/i;
export interface Parsed { specifiers: string[]; dynamic: number; errors: boolean; symbols: Sym[]; bindings: Binding[]; calls: Site[]; metrics: FileMetrics }

/** `wasm` maps a .wasm file name to a URL (browser) or path (tests). */
export async function createParser(wasm: (file: string) => string) {
  await Parser.init({ locateFile: () => wasm("tree-sitter.wasm") });
  const [js, ts, tsx] = await Promise.all(["javascript", "typescript", "tsx"].map((g) => Language.load(wasm(`tree-sitter-${g}.wasm`))));
  const parser = new Parser();
  const literal = (node: Node | null | undefined) => (node?.type === "string" ? node.text.slice(1, -1) : null);

  return (path: string, text: string): Parsed => {
    parser.setLanguage(/\.tsx$/i.test(path) ? tsx! : /\.[mc]?ts$/i.test(path) ? ts! : js!);
    const tree = parser.parse(text)!;
    const index = new Map<number, number>();
    const out: Parsed = { specifiers: [], dynamic: 0, errors: tree.rootNode.hasError, symbols: symbols(tree.rootNode, index), bindings: bindings(tree.rootNode), calls: [], metrics: measure(tree.rootNode, text, index) };
    out.calls = callSites(tree.rootNode, index);
    for (const b of out.bindings) if (b.reexport && !b.from) for (const s of out.symbols)
      if (s.depth === 0 && s.name === b.imported) { s.exported = true; if (b.local === "default") s.isDefault = true; }
    for (const node of tree.rootNode.descendantsOfType(["import_statement", "export_statement", "import_require_clause", "call_expression"])) {
      if (!node) continue;
      if (node.type !== "call_expression") {
        const source = literal(node.childForFieldName("source"));
        if (source !== null) out.specifiers.push(source);
        continue;
      }
      const callee = node.childForFieldName("function");
      if (callee?.type !== "import" && !(callee?.type === "identifier" && callee.text === "require")) continue;
      const source = literal(node.childForFieldName("arguments")?.namedChildren[0]);
      if (source !== null) out.specifiers.push(source);
      else out.dynamic++;
    }
    tree.delete();
    return out;
  };
}
