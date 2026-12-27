import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os'
import type { Runner } from '../run'

/** PH1: where the Mac is: its address there, and the router's hardware one, as addresses repeat from one network to another. */
export interface Network {
  address: string
  router: string
}

const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/

export async function network(run: Runner, all: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces()): Promise<Network | null> {
  for (const [name, addresses] of Object.entries(all)) {
    const own = name.startsWith('en') && addresses?.find((a) => a.family === 'IPv4' && !a.internal && PRIVATE.test(a.address))
    if (!own) continue
    // By its own interface: with a VPN on, the default route is the VPN's.
    const gateway = /gateway: (\S+)/.exec((await run('route', ['-n', 'get', '-ifscope', name, 'default'])).stdout)?.[1]
    const router = gateway && / at ([0-9a-f:]+) /.exec((await run('arp', ['-n', gateway])).stdout)?.[1]
    if (router) return { address: own.address, router }
  }
  return null
}
