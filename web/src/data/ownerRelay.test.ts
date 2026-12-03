import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  hashOwnerToken,
  loadOwnerLink,
  ownerTokenFromLocation,
  submitOwnerAnimals,
} from './ownerRelay'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ownerTokenFromLocation', () => {
  it('reads the token from the hash', () => {
    expect(ownerTokenFromLocation({ hash: '#t=abc123', search: '' })).toBe('abc123')
  })

  it('falls back to the query string and ignores blanks', () => {
    expect(ownerTokenFromLocation({ hash: '', search: '?t=xyz' })).toBe('xyz')
    expect(ownerTokenFromLocation({ hash: '#', search: '' })).toBeNull()
    expect(ownerTokenFromLocation({ hash: '#t=', search: '' })).toBeNull()
  })
})

describe('hashOwnerToken', () => {
  it('returns a stable sha-256 hex digest', async () => {
    expect(await hashOwnerToken('hello')).toBe(
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    )
  })
})

describe('owner relay calls', () => {
  it('loads a link through the rpc', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          batchNumber: 'B-2026-0008',
          ownerName: 'Green Valley Farm',
          animalKind: 'Hog',
          headCount: 3,
          expiresAt: '2026-12-10T00:00:00Z',
          used: false,
          locked: false,
          animals: [],
          submittedAt: null,
          currentStage: 1,
          completedStages: [0],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const state = await loadOwnerLink('secret-token')

    expect(state.batchNumber).toBe('B-2026-0008')
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/rest/v1/rpc/get_owner_link')
    expect(init.headers.apikey).toBeTruthy()
    const body = JSON.parse(init.body)
    expect(body.p_token_hash).toBe(await hashOwnerToken('secret-token'))
  })

  it('submits animals and surfaces function errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: false, error: 'This link is invalid or has expired.' }),
          { status: 200 },
        ),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      submitOwnerAnimals('secret-token', [{ tagNumber: 'H-101', liveWeightKg: 85.5 }]),
    ).resolves.toMatchObject({ ok: true })

    await expect(
      submitOwnerAnimals('secret-token', [{ tagNumber: 'H-101', liveWeightKg: 85.5 }]),
    ).rejects.toThrow('invalid or has expired')
  })
})
