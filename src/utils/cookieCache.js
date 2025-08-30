// Simple cookie-backed cache for small JSON payloads.
// Provides get/set/remove with TTL (seconds).

function _getRaw(name) {
	const match = document.cookie.split('; ').find(row => row.startsWith(name + '='))
	if (!match) return null
	return decodeURIComponent(match.split('=')[1])
}

function _setRaw(name, value, maxAgeSec) {
	const parts = [`${name}=${encodeURIComponent(value)}`]
	if (typeof maxAgeSec === 'number' && isFinite(maxAgeSec)) parts.push(`Max-Age=${Math.floor(maxAgeSec)}`)
	parts.push('Path=/')
	// don't set SameSite/secure here; app runs locally/dev
	document.cookie = parts.join('; ')
}

export const cookieCache = {
	// key: string, ttl in seconds, returns parsed value or null
	get(key) {
		try {
			const raw = _getRaw('jc_' + key)
			if (!raw) return null
			const obj = JSON.parse(raw)
			if (!obj || !obj.v || !obj.e) return null
			if (Date.now() > obj.e) {
				// expired
				this.remove(key)
				return null
			}
			return obj.v
		} catch (e) {
			try { this.remove(key) } catch(_){}
			return null
		}
	},
	// set value (JSON-serializable) with ttl seconds
	set(key, value, ttlSec = 300) {
		try {
			const obj = { v: value, e: Date.now() + (ttlSec * 1000) }
			const s = JSON.stringify(obj)
			// Use cookie Max-Age slightly longer than ttl for safety
			_setRaw('jc_' + key, s, Math.max(60, ttlSec + 30))
			return true
		} catch (e) {
			return false
		}
	},
	remove(key) {
		// expire cookie
		document.cookie = `jc_${key}=; Max-Age=0; Path=/`
	}
}

export default cookieCache
