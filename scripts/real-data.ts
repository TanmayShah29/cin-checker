/**
 * Runs every number in the government CSV files through the checker and lists what it rejects.
 * Put the CSV files in the project folder or in data/raw. Each file gets its own process.
 */
import { spawn } from 'node:child_process'
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { check } from '../src/cin/check.ts'
import { checkList } from '../src/cin/list.ts'

const REGISTER_STATE: Record<string, string> = { orissa: 'odisha', chattisgarh: 'chhattisgarh', pondicherry: 'puducherry' }

function cells(line: string): string[] {
  const out: string[] = []
  for (const m of line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)) out.push(m[1]!)
  return out
}

async function runFile(path: string) {
  const year = new Date().getFullYear()
  const tally: Record<string, number> = {}
  const add = (k: string) => (tally[k] = (tally[k] ?? 0) + 1)
  const rejected: string[] = []
  let state = ''
  let first = true
  let columns = 0
  let open = ''
  let joined = 0
  for await (const part of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
    // An address can contain a line break inside quotes, so join lines until the quotes balance.
    const line = open ? `${open}\n${part}` : part
    if ((line.split('"').length - 1) % 2) {
      open = line
      if (++joined > 20) throw new Error(`Unbalanced quote near: ${line.slice(0, 80)}`)
      continue
    }
    open = ''
    joined = 0
    const c = cells(line)
    if (first) { first = false; columns = c.length; continue }
    if (c.length !== columns) throw new Error(`Expected ${columns} columns, found ${c.length}: ${line.slice(0, 80)}`)
    const number = c[0]!
    state ||= c[12] ?? ''
    const r = check(number, year)
    const foreign = /^F[0-9]{5}$/.test(number)
    add('rows')
    add(foreign ? 'foreign companies (FCRN)' : `${r.kind} ${r.status}`)
    if (r.status === 'invalid' && !foreign) rejected.push(`${number}  ${r.problems.map((p) => p.title).join('; ')}`)
    const listed = checkList(number, year)
    if (listed.length !== 1 || listed[0]!.status !== r.status) {
      add('MISMATCH between one number and a list')
      rejected.push(`${JSON.stringify(number)}  alone: ${r.status}, in a list: ${listed.map((x) => `${x.value} ${x.status}`)}`)
    }
    if (r.kind === 'CIN' && r.status !== 'invalid') {
      if (r.facts.listing === c[10]) add('listing agrees with register')
      if (r.facts.year === c[8]!.slice(0, 4)) add('year agrees with register')
      if (r.facts.state!.toLowerCase().startsWith(REGISTER_STATE[c[12]!] ?? c[12]!)) add('state agrees with register')
    }
  }
  if (open) throw new Error('The file ends inside a quoted value, so rows may be missing.')
  console.log(JSON.stringify({ state, tally, rejected }))
}

if (process.argv[2]) await runFile(process.argv[2])
else {
  const files = ['.', 'data/raw'].filter((d) => existsSync(d))
    .flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.csv')).map((f) => `${d}/${f}`))
    .filter((f) => statSync(f).size > 0)
  if (!files.length) throw new Error('No CSV files found. Download them from data.gov.in first.')
  const total: Record<string, number> = {}
  await Promise.all(files.map((f) => new Promise<void>((done, fail) => {
    let out = ''
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), f], { stdio: ['ignore', 'pipe', 'inherit'] })
    child.stdout.on('data', (d) => (out += d))
    child.on('close', (code) => {
      if (code) return fail(new Error(`${f} failed`))
      const { state, tally, rejected } = JSON.parse(out) as { state: string; tally: Record<string, number>; rejected: string[] }
      for (const [k, n] of Object.entries(tally)) total[k] = (total[k] ?? 0) + n
      console.log(`${state}: ${tally.rows!.toLocaleString('en-IN')} rows, ${rejected.length} rejected`)
      rejected.forEach((r) => console.log(`   ${r}`))
      done()
    })
  })))
  console.log('\nAll files together')
  for (const [k, n] of Object.entries(total).sort()) console.log(`   ${k}: ${n.toLocaleString('en-IN')}`)
}
