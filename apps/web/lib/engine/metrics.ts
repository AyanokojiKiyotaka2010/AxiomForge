import type { Node } from "web-tree-sitter";

export interface FunctionMetric { index: number; complexity: number; nesting: number; body: string | null; standalone: boolean }
export interface FileMetrics { code: number; comment: number; blank: number; functions: FunctionMetric[]; refs: string[] }

const FUNCTION = /^(function_declaration|generator_function_declaration|function_expression|generator_function|arrow_function|method_definition)$/;
const BRANCH = /^(if_statement|for_statement|for_in_statement|while_statement|do_statement|switch_case|catch_clause|ternary_expression)$/;
const NESTS = /^(if_statement|for_statement|for_in_statement|while_statement|do_statement|switch_statement|try_statement)$/;
export const MIN_CLONE_TOKENS = 50;

/** Definitions are in docs/metrics.md. `index` maps node id to symbol index. */
export function measure(root: Node, text: string, index: Map<number, number>): FileMetrics {
  const lines = text.replace(/\n$/, "").split("\n");
  const code = new Set<number>(), comment = new Set<number>(), refs = new Set<string>();
  const functions: FunctionMetric[] = [];
  const walk = (node: Node, fn: FunctionMetric | null, depth: number, tokens: string[] | null) => {
    if (node.type === "comment") {
      for (let row = node.startPosition.row; row <= node.endPosition.row; row++) comment.add(row);
      return;
    }
    let own = tokens;
    const symbol = index.get(node.id);
    if (symbol !== undefined && FUNCTION.test(node.type)) {
      // Handlers and object members are called by whoever holds the object, so only these can look unused.
      const standalone = /function_declaration$/.test(node.type) || node.parent?.type === "variable_declarator";
      fn = { index: symbol, complexity: 1, nesting: 0, body: null, standalone };
      functions.push(fn); depth = 0; own = [];
    } else if (fn) {
      const operator = node.type === "binary_expression" ? node.childForFieldName("operator")?.type : "";
      if (BRANCH.test(node.type) || operator === "&&" || operator === "||" || operator === "??") fn.complexity++;
      // `else if` continues the same level.
      if (NESTS.test(node.type) && node.parent?.type !== "else_clause") fn.nesting = Math.max(fn.nesting, ++depth);
    }
    if (node.childCount === 0) {
      if (node.text.trim()) for (let row = node.startPosition.row; row <= node.endPosition.row; row++) code.add(row);
      // The function's own name is left out, so renaming alone does not hide a copy.
      const ownName = node.parent && FUNCTION.test(node.parent.type) && node.parent.childForFieldName("name")?.id === node.id;
      if (!ownName) own?.push(node.text);
      if (/identifier/.test(node.type)) {
        const p = node.parent;
        const declares = p && /(_declaration|method_definition|variable_declarator)$/.test(p.type) && p.childForFieldName("name")?.id === node.id;
        if (!declares) refs.add(node.text);
      }
    }
    for (const child of node.children) if (child) walk(child, fn, depth, own);
    if (own !== tokens) {
      if (own!.length >= MIN_CLONE_TOKENS) fn!.body = own!.join(" ");
      tokens?.push(...own!);
    }
  };
  walk(root, null, 0, null);
  const blank = lines.filter((l, i) => !l.trim() && !code.has(i) && !comment.has(i)).length;
  return { code: code.size, comment: [...comment].filter((row) => !code.has(row)).length, blank, functions, refs: [...refs] };
}
