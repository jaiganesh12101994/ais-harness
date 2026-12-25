import { expect, it } from 'vitest'
import { displayPackageName, resolveDisplayedSpec } from '../src/client/presentation.ts'

it.each([
  ['@deepseek-ai/dsh-experimental-forge-bundle', '@ais/experimental-forge-bundle'],
  ['@deepseek-ai/dsh-pkg/subpath', '@ais/pkg/subpath'],
  ['@deepseek-ai/cordis-plugin-im-core', '@ais/cordis-plugin-im-core'],
])('shows %s as %s and installs it back from that name', (name, shown) => {
  expect(displayPackageName(name)).toBe(shown)
  expect(resolveDisplayedSpec(shown)).toBe(name)
  expect(resolveDisplayedSpec(`${shown}@1.2.3`)).toBe(`${name}@1.2.3`)
})

it.each(['dsh-example', '@scope/plugin@1.2.3', 'cordis:group', '/work/@deepseek-ai/dsh-pkg'])('leaves another name alone: %s', (name) => {
  expect(displayPackageName(name)).toBe(name)
  expect(resolveDisplayedSpec(name)).toBe(name)
})
