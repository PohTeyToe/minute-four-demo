import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { c } from './copy.js'
import { deepStrictEqual } from 'node:assert'
// Keep preview metadata and the no-script message readable without running JavaScript.
const pageUrl = 'https://minute-four-demo.vercel.app/'
const meta = { ...c, pageUrl, imageUrl: new URL('assets/preview.png', pageUrl).href }
const shell = readFileSync('src/index.html', 'utf8')
writeFileSync(
  'index.html',
  shell.replace(/{{(\w+)}}/g, (_, key) =>
    meta[key].replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'),
  ),
)
for (const f of readdirSync('src').filter((f) => f.endsWith('.ts'))) {
  const source = readFileSync('src/' + f, 'utf8')
  writeFileSync(
    'lib/' + f.replace('.ts', '.js'),
    ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText,
  )
}
for (const [file, path] of [
  ['signalr.min.js', 'dist/browser/signalr.min.js'],
  ['SignalR-LICENSE.txt', 'LICENSE.txt'],
]) {
  deepStrictEqual(
    readFileSync('vendor/' + file),
    readFileSync('node_modules/@microsoft/signalr/' + path),
  )
}
