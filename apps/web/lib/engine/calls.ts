import type { Node } from "web-tree-sitter";

/** A call site. `from` and `local` are symbol indexes; `from: -1` is module level. */
export interface Site { from: number; line: number; name: string; object: string | null; local: number | null; opaque: boolean }

const named = (n: Node) => n.namedChildren.filter((c): c is Node => !!c);
const FUNCTIONS = /^(function_declaration|generator_function_declaration|function_expression|generator_function|arrow_function|method_definition)$/;

/** Identifiers introduced by a parameter or destructuring pattern, not those in default values. */
function patternNames(node: Node): string[] {
  if (node.type === "identifier" || node.type === "shorthand_property_identifier_pattern") return [node.text];
  if (/assignment_pattern$/.test(node.type)) return patternNames(node.childForFieldName("left")!);
  if (node.type === "pair_pattern") return patternNames(node.childForFieldName("value")!);
  if (/(required|optional)_parameter/.test(node.type)) return node.childForFieldName("pattern") ? patternNames(node.childForFieldName("pattern")!) : [];
  if (node.type === "type_annotation") return [];
  return named(node).flatMap(patternNames);
}

/** What a scope declares: a symbol index, or null for a value that cannot be followed. */
function declarations(scope: Node, index: Map<number, number>) {
  const out = new Map<string, number | null>();
  const opaque = (node: Node | null) => { if (node) for (const n of patternNames(node)) out.set(n, null); };
  if (FUNCTIONS.test(scope.type)) {
    opaque(scope.childForFieldName("parameters")); opaque(scope.childForFieldName("parameter"));
    if (scope.type === "function_expression") opaque(scope.childForFieldName("name"));
  }
  if (scope.type === "catch_clause") opaque(scope.childForFieldName("parameter"));
  if (scope.type === "for_in_statement") opaque(scope.childForFieldName("left"));
  if (scope.type !== "program" && scope.type !== "statement_block" && scope.type !== "for_statement") return out;
  for (let child of named(scope)) {
    if (child.type === "export_statement") child = child.childForFieldName("declaration") ?? child;
    if (/^(function|generator_function|class|abstract_class)_declaration$/.test(child.type))
      out.set(child.childForFieldName("name")!.text, index.get(child.id) ?? null);
    if (child.type === "lexical_declaration" || child.type === "variable_declaration") for (const d of named(child)) {
      const name = d.childForFieldName("name"), value = d.childForFieldName("value");
      if (name?.type === "identifier") out.set(name.text, value ? index.get(value.id) ?? null : null);
      else opaque(name);
    }
  }
  return out;
}

export function callSites(root: Node, index: Map<number, number>): Site[] {
  const cache = new Map<number, Map<string, number | null>>();
  return root.descendantsOfType(["call_expression", "new_expression", "jsx_opening_element", "jsx_self_closing_element"]).flatMap((node) => {
    if (!node) return [];
    const jsx = node.type.startsWith("jsx");
    let callee = node.childForFieldName(jsx ? "name" : node.type === "new_expression" ? "constructor" : "function");
    if (!callee || callee.type === "import" || callee.text === "require" || (jsx && !/^[A-Z]/.test(callee.text))) return [];
    while (callee.type === "parenthesized_expression" || callee.type === "non_null_expression") callee = callee.namedChildren[0]!;
    let name = "(computed)", object: string | null = null;
    if (callee.type === "identifier" || callee.type === "super") name = callee.text;
    else if (callee.type === "member_expression") {
      name = callee.childForFieldName("property")!.text;
      object = callee.childForFieldName("object")!.text.slice(0, 80);
    }
    let from = -1, local: number | null = null, opaque = false, found = false;
    const root_ = object?.split(/[.([?]/)[0] ?? name;
    for (let up = node.parent; up; up = up.parent) {
      const own = index.get(up.id);
      if (from < 0 && own !== undefined && FUNCTIONS.test(up.type)) from = own;
      if (found) continue;
      let scope = cache.get(up.id);
      if (!scope) cache.set(up.id, (scope = declarations(up, index)));
      if (!scope.has(root_)) continue;
      found = true;
      const value = scope.get(root_)!;
      if (value === null) opaque = true; else local = value;
    }
    return [{ from, line: node.startPosition.row + 1, name, object, local, opaque }];
  });
}
