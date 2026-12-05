// Reporter für node --test (tools/runtests.mjs): je Test eine JSON-Zeile { file, name, ms, slow, fail }. slow = „[langsam]“ im Namen des
// Tests oder eines umgebenden Tests. Gemessen werden die Tests der obersten Ebene (Untertests stecken in deren Dauer).
export default async function* slowReporter(source) {
  const parents = [];
  for await (const e of source) {
    if (e.type === 'test:start') parents[e.data.nesting] = e.data.name;
    if (e.type !== 'test:pass' && e.type !== 'test:fail') continue;
    const d = e.data;
    if (d.nesting !== 0 || d.skip || d.todo || !d.file || d.name === d.file || d.name.endsWith('.test.js')) continue;
    const slow = parents.slice(0, d.nesting + 1).some((n) => n?.includes('[langsam]')) || d.name.includes('[langsam]');
    yield JSON.stringify({ file: d.file, name: d.name, ms: Math.round(d.details?.duration_ms ?? 0), slow, fail: e.type === 'test:fail' }) + '\n';
  }
}
