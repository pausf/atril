export interface FakeDelivery { id: string; agent: string; status: string; answer: string | null; error: string | null }
export interface Fake {
  seen: { method: string; url: string; body: Record<string, unknown> }[]
  pending: Map<string, { prompts: unknown[]; approvals: unknown[]; browserTakeovers: unknown[] }>
  agents: { id: string; name: string; text?: string; routines: { id: string; name: string; active: boolean; skip?: string }[] }[]
  deliveries: Map<string, FakeDelivery>
  token: string
  port: number
  stop(): Promise<void>
}
export function startFake(o: { dir: string; thinkMs?: number; fail?: (url: string, seen: Fake['seen']) => number | 'cut' | undefined }): Promise<Fake>
