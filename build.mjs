import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { deepStrictEqual } from 'node:assert'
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
