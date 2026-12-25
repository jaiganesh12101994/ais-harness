import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { installProxyFromEnvironment } from '@deepseek-ai/dsh-http-proxy'
import { expect, it } from 'vitest'
import { requestJson } from '../src/request.ts'

it('goes through the configured proxy', async () => {
  const seen: string[] = []
  const proxy = createServer((request, response) => {
    seen.push(request.url ?? '')
    response.writeHead(502).end()
  })
  await new Promise<void>((resolve) => { proxy.listen(0, '127.0.0.1', resolve) })
  const value = `http://127.0.0.1:${String((proxy.address() as AddressInfo).port)}`
  const dispose = await installProxyFromEnvironment({ get: name => name === 'HTTP_PROXY' ? { value } : undefined }, () => undefined)
  try {
    await expect(requestJson({
      service: 'Probe', url: new URL('http://search-probe.invalid/search'), init: { method: 'GET', headers: {} }, recovery: {},
    })).rejects.toMatchObject({ message: 'Probe answered HTTP 502.' })
    expect(seen).toEqual(['http://search-probe.invalid/search'])
  } finally {
    await dispose()
    await new Promise(resolve => proxy.close(resolve))
  }
})
