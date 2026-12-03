import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabaseConfig'

export interface OwnerAnimal {
  tagNumber: string
  liveWeightKg: number
}

export type OwnerWeightMode = 'per_tag' | 'total'

export interface OwnerLinkState {
  ok: true
  batchNumber: string
  ownerName: string
  animalKind: string
  headCount: number
  expiresAt: string
  used: boolean
  locked: boolean
  weightMode: OwnerWeightMode
  animals: OwnerAnimal[]
  submittedAt: string | null
  currentStage: number
  completedStages: number[]
}

export interface OwnerSubmitResult {
  ok: true
  headCount: number
  totalWeightKg: number
  weightMode: OwnerWeightMode
  submittedAt: string
}

interface RelayLocation {
  hash: string
  search: string
}

// Publishable keys are safe to ship in the browser; RLS and the relay functions gate access.
const RELAY_URL = SUPABASE_URL
const RELAY_ANON_KEY = SUPABASE_ANON_KEY

export function ownerTokenFromLocation(location: RelayLocation): string | null {
  const fromHash = new URLSearchParams(location.hash.replace(/^#/, '')).get('t')?.trim()
  if (fromHash) return fromHash
  const fromQuery = new URLSearchParams(location.search).get('t')?.trim()
  return fromQuery || null
}

export async function hashOwnerToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

async function callRelay<T>(fn: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${RELAY_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: RELAY_ANON_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach the cloud. Check the connection and try again.')
  }

  if (!response.ok) {
    throw new Error('The owner link service is unavailable right now. Try again shortly.')
  }

  return (await response.json()) as T
}

export async function loadOwnerLink(token: string): Promise<OwnerLinkState> {
  const result = await callRelay<OwnerLinkState & { error?: string; weightMode?: OwnerWeightMode }>(
    'get_owner_link',
    {
      p_token_hash: await hashOwnerToken(token),
    },
  )

  if (!result.ok) {
    throw new Error(result.error ?? 'This owner link is invalid or has expired.')
  }

  return { ...result, weightMode: result.weightMode ?? 'per_tag' }
}

export async function submitOwnerAnimals(
  token: string,
  animals: OwnerAnimal[],
): Promise<OwnerSubmitResult> {
  const result = await callRelay<OwnerSubmitResult & { error?: string }>('submit_owner_list', {
    p_token_hash: await hashOwnerToken(token),
    p_animals: animals,
  })

  if (!result.ok) {
    throw new Error(result.error ?? 'The list could not be sent. Try again.')
  }

  return result
}

export async function submitOwnerTotal(
  token: string,
  totalWeightKg: number,
): Promise<OwnerSubmitResult> {
  const result = await callRelay<OwnerSubmitResult & { error?: string }>('submit_owner_total', {
    p_token_hash: await hashOwnerToken(token),
    p_total_weight_kg: totalWeightKg,
  })

  if (!result.ok) {
    throw new Error(result.error ?? 'The total weight could not be sent. Try again.')
  }

  return result
}
