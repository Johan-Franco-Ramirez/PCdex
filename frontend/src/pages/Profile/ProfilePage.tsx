import { useState, type FormEvent } from 'react'
import { api, type AuthUser } from '../../services/api'

/** Edita solo el nombre de la sesión; el servidor decide la cuenta afectada. */
export default function ProfilePage({ user, onUpdated }: { user: AuthUser; onUpdated: (user: AuthUser) => void }) {
  const [name, setName] = useState(user.username)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setMessage(''); setError('')
    try {
      const result = await api<{user: AuthUser}>('/api/auth/perfil', 'PATCH', { username: name.trim() })
      onUpdated(result.user); setName(result.user.username); setMessage('Nombre actualizado.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el nombre.') }
    finally { setBusy(false) }
  }
  return <main className="catalog-main"><h1>Mi perfil</h1><section className="panel p-6">
    <p>Correo: {user.email}</p><form onSubmit={submit}>
      <label className="module-field">Nombre de usuario<input value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={80}/></label>
      <button className="module-button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar nombre'}</button>
    </form>{message && <p role="status">{message}</p>}{error && <p role="alert" className="field-error">{error}</p>}
  </section></main>
}
