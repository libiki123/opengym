// Free cross-device sync without a server: the whole state is kept as one JSON file in a
// *private* GitHub Gist. The user pastes a personal access token with only the `gist` scope;
// every device using the same token finds the same gist (by its file name) and syncs to it.
// Used by builds with no backend account (GitHub Pages demo, guest mode).
const TOKEN = 'gym_gh_token'
const GIST = 'gym_gh_gist'
const FILE = 'opengym-data.json'
const API = 'https://api.github.com'

export const ghToken = () => localStorage.getItem(TOKEN) || ''
export const ghEnabled = () => !!ghToken()
// Per-device (never synced): only the main device uploads on its own. Others only download.
const MAIN = 'gym_gh_main'
export const ghIsMain = () => localStorage.getItem(MAIN) !== '0'
export const ghSetMain = on => localStorage.setItem(MAIN, on ? '1' : '0')

async function gh(path, opts = {}) {
  let res
  try { res = await fetch(API + path, {
    ...opts,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${ghToken()}`,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {})
    }
  }) } catch (e) { throw new Error('Can’t reach GitHub — are you offline? Changes are kept on this device.') }
  if (!res.ok) {
    const err = new Error(res.status === 401 ? 'Invalid GitHub token' : `GitHub error ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

// Find this user's openGym gist (or create it). Cached id is re-checked on 404.
async function gistId() {
  const cached = localStorage.getItem(GIST)
  if (cached) return cached
  for (let page = 1; page <= 10; page++) {
    const list = await gh(`/gists?per_page=100&page=${page}`)
    const hit = list.find(g => g.files && g.files[FILE])
    if (hit) { localStorage.setItem(GIST, hit.id); return hit.id }
    if (list.length < 100) break
  }
  return null
}

// Returns the remote state, or null when there is no gist yet.
export async function ghPull() {
  let id = await gistId()
  if (!id) return null
  let g
  try { g = await gh(`/gists/${id}`) } catch (e) {
    if (e.status !== 404) throw e
    localStorage.removeItem(GIST)
    id = await gistId()
    if (!id) return null
    g = await gh(`/gists/${id}`)
  }
  const f = g.files[FILE]
  if (!f) return null
  const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content
  return JSON.parse(text)
}

export async function ghPush(state) {
  const files = { [FILE]: { content: JSON.stringify(state) } }
  const id = await gistId()
  if (id) {
    try { await gh(`/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files }) }); return }
    catch (e) { if (e.status !== 404) throw e; localStorage.removeItem(GIST) }
  }
  const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'openGym sync data', public: false, files }) })
  localStorage.setItem(GIST, g.id)
}

// Validates the token (and its gist scope) before saving it.
export async function ghConnect(token) {
  localStorage.setItem(TOKEN, token.trim())
  localStorage.removeItem(GIST)
  try { await gh('/gists?per_page=1') } catch (e) { ghDisconnect(); throw e }
}

export function ghDisconnect() {
  localStorage.removeItem(TOKEN)
  localStorage.removeItem(GIST)
}
