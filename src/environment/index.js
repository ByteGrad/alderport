import { atmosphere } from './atmosphere.js'
import { bay, headlands } from './bay.js'
import { harbour } from './harbour.js'
import { streets } from './streets.js'

export function createEnvironment(scene, renderer) {
  const sky = atmosphere(scene, renderer)
  const tide = bay(scene, sky)
  headlands(scene, sky)
  const lamps = streets(scene)
  const lantern = harbour(scene)
  return {
    update(elapsedSeconds, camera) {
      tide(elapsedSeconds)
      lantern(elapsedSeconds, camera, sky.dusk.value)
    },
    setDusk(enabled) {
      sky.setDusk(!!enabled)
      lamps(!!enabled)
    },
  }
}
