import type { Node } from "web-tree-sitter";

export type Kind = "function" | "method" | "class" | "interface" | "type" | "enum";
export interface Sym { name: string; kind: Kind; line: number; end: number; depth: number; exported: boolean; isDefault: boolean; extends: string[]; implements: string[] }
/** `from: null` is a local export; `imported: "*"` is a namespace or star. */
export interface Binding { local: string; imported: string; from: string | null; reexport: boolean }

const KINDS: Record<string, Kind> = {
  function_declaration: "function", generator_function_declaration: "function", function_expression: "function",
  generator_function: "function", arrow_function: "function", method_definition: "method", class: "class",
  class_declaration: "class", abstract_class_declaration: "class", interface_declaration: "interface",
  type_alias_declaration: "type", enum_declaration: "enum",
};
const bare = (text: string) => text.replace(/<[\s\S]*$/, "").trim();
const named = (node: Node) => node.namedChildren.filter((c): c is Node => !!c);

function nameOf(node: Node) {
  const own = node.childForFieldName("name");
  if (own) return own.text;
  const parent = node.parent;
  const holder = parent?.childForFieldName("name") ?? parent?.childForFieldName("key") ?? parent?.childForFieldName("left");
  return holder && ["variable_declarator", "pair", "assignment_expression", "public_field_definition", "field_definition"].includes(parent!.type)
    ? holder.text : parent?.type === "export_statement" ? "default" : "(anonymous)";
}

function heritage(node: Node) {
  const out = { extends: [] as string[], implements: [] as string[] };
  for (const child of named(node)) {
    if (child.type === "extends_type_clause") out.extends.push(...named(child).map((c) => bare(c.text)));
    if (child.type !== "class_heritage") continue;
    for (const part of named(child)) {
      if (part.type === "implements_clause") out.implements.push(...named(part).map((c) => bare(c.text)));
      else {
        const value = part.type === "extends_clause" ? part.childForFieldName("value") : part;
        if (value) out.extends.push(bare(value.text));
      }
    }
  }
  return out;
}

/** Every function, method, class and type, including nested and anonymous functions. */
export function symbols(root: Node, index: Map<number, number> = new Map()): Sym[] {
  const out: Sym[] = [];
  const stack: [Node, number][] = [[root, 0]];
  while (stack.length) {
    const [node, depth] = stack.pop()!;
    const kind = node.isNamed ? KINDS[node.type] : undefined;
    if (kind) {
      let up = node.parent;
      while (up && ["variable_declarator", "lexical_declaration", "variable_declaration"].includes(up.type)) up = up.parent;
      const exported = up?.type === "export_statement";
      index.set(node.id, out.length);
      out.push({ name: nameOf(node), kind, line: node.startPosition.row + 1, end: node.endPosition.row + 1, depth,
        exported, isDefault: exported && up!.children.some((c) => c?.type === "default"), ...heritage(node) });
    }
    for (const child of named(node).reverse()) stack.push([child, kind ? depth + 1 : depth]);
  }
  return out;
}

export function bindings(root: Node): Binding[] {
  const out: Binding[] = [];
  for (const node of named(root)) {
    if (node.type !== "import_statement" && node.type !== "export_statement") continue;
    const source = node.childForFieldName("source");
    const from = source ? source.text.slice(1, -1) : null;
    const reexport = node.type === "export_statement";
    const add = (local: string, imported: string) => out.push({ local, imported, from, reexport });
    for (const spec of node.descendantsOfType(["import_specifier", "export_specifier"])) {
      const name = spec!.childForFieldName("name")!.text;
      const alias = spec!.childForFieldName("alias")?.text ?? name;
      add(alias, name);
    }
    for (const clause of named(node)) {
      if (clause.type === "import_clause") for (const c of named(clause)) {
        if (c.type === "identifier") add(c.text, "default");
        if (c.type === "namespace_import") add(c.namedChildren[0]!.text, "*");
      }
    }
    if (reexport && from && node.children.some((c) => c?.type === "*")) add("*", "*");
    if (reexport && !from && node.children.some((c) => c?.type === "default")) {
      const value = node.childForFieldName("value");
      if (value?.type === "identifier") add("default", value.text);
    }
  }
  return out;
}
