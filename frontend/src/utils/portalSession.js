const SESSION_VERSION = 1

export const PORTAL_SESSION_KEYS = {
  student: 'studentPortalSession',
  author: 'authorPortalSession',
  librarian: 'librarianPortalSession',
}

export const savePortalSession = (sessionKey, payload) => {
  if (!sessionKey || !payload) return
  localStorage.setItem(sessionKey, JSON.stringify({
    version: SESSION_VERSION,
    updatedAt: new Date().toISOString(),
    ...payload,
  }))
}

/** Returns null for anything missing, malformed or written by a newer version. */
export const loadPortalSession = (sessionKey) => {
  if (!sessionKey) return null
  const raw = localStorage.getItem(sessionKey)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    if (!parsed.version || parsed.version > SESSION_VERSION) return null
    return parsed
  } catch {
    localStorage.removeItem(sessionKey)
    return null
  }
}

export const clearPortalSession = (sessionKey) => {
  if (!sessionKey) return
  localStorage.removeItem(sessionKey)
}

export const clearAllPortalSessions = () => {
  Object.values(PORTAL_SESSION_KEYS).forEach((key) => localStorage.removeItem(key))
}
