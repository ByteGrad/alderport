// Run from the project with npm run refresh:register. Uses the local Bright Data CLI login.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, renameSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { parsePlan } from './src/data/index.js'

const collector = process.env.BRIGHTDATA_COLLECTOR_ID?.trim()
if (!/^c_[a-zA-Z0-9_-]+$/.test(collector || '')) {
  console.error('Set BRIGHTDATA_COLLECTOR_ID to your own Discovery collector ID. See README.md.')
  process.exit(1)
}
const url = 'https://bytegrad.github.io/alderport/register/'
const work = mkdtempSync(join(tmpdir(), 'alderport-'))
try {
  const path = join(work, 'run.json')
  const args = ['-y', '@brightdata/cli@0.4.3', 'scraper', 'run', collector, url, '--pretty', '-o', path]
  console.log('npx', ...args)
  execFileSync('npx', args, { stdio: 'inherit' })
  const plan = parsePlan(readFileSync(path, 'utf8'))
  const target = new URL('./src/data/register.json', import.meta.url)
  const staged = new URL('./src/data/register.json.tmp', import.meta.url)
  writeFileSync(staged, JSON.stringify(plan, null, 2) + '\n')
  renameSync(staged, target)
  console.log('Saved register.json with 18 built and 3 proposed buildings.')
} finally {
  rmSync(work, { recursive: true, force: true })
}
