// Keeps only the top-level statements that the entry file reaches. Kept statements stay word for word.
import ts from "typescript"; import fs from "fs"; import path from "path";
const [root, out] = process.argv.slice(2).map(p => path.resolve(p)); const entry = path.join(root, "src/entry.ts");
const cuts = new Set((process.argv[4] ?? "").split(",").filter(Boolean));
const p = ts.createProgram([entry], { target: 9, module: 99, moduleResolution: 100, jsx: 4, allowJs: true, skipLibCheck: true, noEmit: true, noLib: true, types: [] }); const c = p.getTypeChecker();
const own = f => f.fileName.startsWith(root + "/src/"); const keep = new Map(), why = new Map(); const q = [], ext = new Map();
const top = n => { while (n.parent && !ts.isSourceFile(n.parent)) n = n.parent; return n; };
const names = s => ts.isVariableStatement(s) ? s.declarationList.declarations.map(d => d.name.getText()).join(",") : s.name?.getText() ?? ts.SyntaxKind[s.kind];
const add = (s, from) => { const f = s.getSourceFile(); if (!own(f) || ts.isImportDeclaration(s)) return; if (!keep.has(f)) { keep.set(f, new Set()); }
  if (keep.get(f).has(s)) return; keep.get(f).add(s); why.set(f.fileName.slice(root.length + 5) + ":" + names(s), from); q.push(s); };
const imp = new Map();
const visit = (n, from, f) => { if (ts.isIdentifier(n)) { let s = (n.parent && ts.isShorthandPropertyAssignment(n.parent)) ? c.getShorthandAssignmentValueSymbol(n.parent) : c.getSymbolAtLocation(n);
    if (s) { for (const d of s.declarations ?? []) { const t = top(d); if (ts.isImportDeclaration(t) && t.getSourceFile() === f) { if (!imp.has(f)) imp.set(f, new Set()); imp.get(f).add(s.name); } }
      if (s.flags & ts.SymbolFlags.Alias) s = c.getAliasedSymbol(s); if (!cuts.has(s.name)) for (const d of s.declarations ?? []) if (!ts.isSourceFile(d)) add(top(d), from); } } ts.forEachChild(n, x => visit(x, from, f)); };
const ef = p.getSourceFile(entry); for (const s of ef.statements) { keep.set(ef, new Set([...(keep.get(ef) ?? []), s])); for (const e of s.exportClause.elements) { let y = c.getSymbolAtLocation(e.name); if (y.flags & ts.SymbolFlags.Alias) y = c.getAliasedSymbol(y); for (const d of y.declarations) add(top(d), "entry"); } }
while (q.length) { const s = q.pop(); const f = s.getSourceFile(); visit(s, f.fileName.slice(root.length + 5) + ":" + names(s), f); }
let L = 0, side = []; const rows = [];
fs.rmSync(out, { recursive: true, force: true });
for (const [f, set] of keep) { const src = f.text; let t = "";
  for (const s of f.statements) {
    if (ts.isImportDeclaration(s)) { const cl = s.importClause; const used = imp.get(f) ?? new Set(); const mod = s.moduleSpecifier.getText(); if (!cl) { side.push(f.fileName.slice(root.length + 5) + " import " + mod); continue; }
      const def = cl.name && used.has(cl.name.text) ? cl.name.text : ""; const nb = cl.namedBindings; let nm = "";
      if (nb && ts.isNamespaceImport(nb)) { if (used.has(nb.name.text)) nm = "* as " + nb.name.text; } else if (nb) { const e = nb.elements.filter(e => used.has(e.name.text) && !cuts.has((e.propertyName ?? e.name).text)); if (e.length) nm = "{ " + e.map(x => x.getText()).join(", ") + " }"; }
      if (def || nm) t += `import ${cl.isTypeOnly ? "type " : ""}${[def, nm].filter(Boolean).join(", ")} from ${mod};\n`; continue; }
    if (set.has(s)) t += src.slice(s.getFullStart(), s.end) + "\n"; else if (ts.isExpressionStatement(s)) side.push(f.fileName.slice(root.length + 5) + " " + s.getText().slice(0, 80)); }
  const o = path.join(out, f.fileName.slice(root.length)); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, t); const n = t.split("\n").length; L += n; rows.push([n, f.fileName.slice(root.length + 5)]); }
rows.sort((a, b) => b[0] - a[0]); console.log("files", rows.length, "lines", L); for (const r of rows) console.log(r.join(" ")); console.log("SIDE", side.join("\n")); fs.writeFileSync(out + "/why.json", JSON.stringify(Object.fromEntries(why), null, 1));
