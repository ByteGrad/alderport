import { parsePlan, originalPlan, revisedPlan } from './data/index.js'
import { icon } from './icons.js'
import originalFile from './data/register.json?url'
import revisedFile from './data/revised.json?url'

const sources = { original: 'register.json', revised: 'Sample data' }
const samples = { original: originalPlan, revised: revisedPlan }
const keys = Object.keys(samples)
const prefix = 'alderport:plan:'
const $ = (id) => document.getElementById(id)

export function createPlans(onChange) {
  const plans = { ...samples },
    labels = {}
  function refresh() {
    for (const key of keys) {
      $('filename-' + key).textContent = labels[key] || sources[key]
    }
    $('restore').hidden = !keys.some((key) => labels[key])
    $('source').textContent = keys
      .map(
        (key) => (key === 'original' ? 'Original' : 'Revised') + ' plan · ' + (labels[key] || sources[key]),
      )
      .join('  /  ')
  }
  function message(text, ok = false) {
    $('feedback').textContent = text
    $('feedback').classList.toggle('ok', ok)
  }
  function persist(key) {
    try {
      if (labels[key])
        localStorage.setItem(
          prefix + (key === 'original' ? 'register' : key),
          JSON.stringify({ name: labels[key], plan: plans[key] }),
        )
      else localStorage.removeItem(prefix + (key === 'original' ? 'register' : key))
    } catch {
      message('The change is active for this session. Browser storage is unavailable.')
    }
  }
  for (const key of keys) {
    try {
      const prev = JSON.parse(localStorage.getItem(prefix + (key === 'original' ? 'register' : key)))
      if (prev) {
        plans[key] = parsePlan(prev.plan)
        labels[key] = prev.name
      }
    } catch {
      /* Ignore corrupted or unavailable browser storage. */
    }
    const row = document.createElement('div')
    row.className = 'file'
    const name = key === 'original' ? 'Original' : 'Revised'
    row.innerHTML = `
      <label for="json-${key}">${name} plan<span id="filename-${key}"></span></label>
      <a href="${key === 'original' ? originalFile : revisedFile}" download="${key === 'original' ? 'register' : key}.json" title="Download ${key} plan" aria-label="Download ${key} plan">${icon('download')}</a>
      <button class="small" aria-label="Load ${key} plan">Choose file</button>
      <input type="file" id="json-${key}" accept=".json,application/json" hidden>`
    $('files').append(row)
    const input = row.querySelector('input')
    row.querySelector('button').onclick = () => input.click()
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return
      input.value = ''
      let plan
      try {
        plan = parsePlan(await file.text())
      } catch (error) {
        message(name + ' plan · ' + error.message)
        return
      }
      plans[key] = plan
      labels[key] = file.name
      message(name + ' plan loaded. All 21 records passed validation.', true)
      persist(key)
      refresh()
      onChange(key === 'original' ? 'proposed' : 'revised')
    }
  }
  $('restore').onclick = () => {
    message('Default plans restored.', true)
    for (const key of keys) {
      plans[key] = samples[key]
      delete labels[key]
      persist(key)
    }
    refresh()
    onChange('existing')
  }
  refresh()
  $('import').onclick = () => {
    message('')
    $('importDialog').showModal()
  }
  $('done').onclick = () => $('importDialog').close()
  $('help').onclick = () => $('guide').showModal()
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick = () => dialog.close()
    dialog.onclick = (e) => {
      if (e.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
        dialog.close()
    }
  }
  return plans
}
