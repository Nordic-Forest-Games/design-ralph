// Fails when a raw colour is written outside src/styles/tokens.css. Everything else uses tokens.
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TOKENS = path.join('src', 'styles', 'tokens.css')

/** CSS: hex colours and colour functions. TSX: the same, inside string literals. */
const CSS_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi
const TSX_COLOUR = /['"`]\s*(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\()/gi

export function rawColours(file, text) {
  if (file === TOKENS) {
    return []
  }
  const pattern = file.endsWith('.css') ? CSS_COLOUR : TSX_COLOUR
  return text
    .split('\n')
    .flatMap((line, index) => (line.match(pattern) ? [`${file}:${index + 1}: ${line.trim()}`] : []))
}

async function* sourceFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* sourceFiles(file)
    } else if (/\.(css|tsx?)$/.test(entry.name)) {
      yield file
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = []
  for await (const file of sourceFiles('src')) {
    found.push(...rawColours(file, await readFile(file, 'utf8')))
  }
  if (found.length > 0) {
    console.error(`Raw colours outside ${TOKENS}. Use a var(--color-…) token:\n${found.join('\n')}`)
    process.exit(1)
  }
}
