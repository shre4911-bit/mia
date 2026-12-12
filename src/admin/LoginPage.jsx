import { useState } from 'react'
import { Navigate, Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LockKeyhole } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/auth'
import { Brand } from './Shared'

export default function LoginPage() {
  const { isOwner, loading: authLoading, verifyOwner } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (authLoading) return <div className="admin-loading"><span className="spinner" /> Checking your session…</div>
  if (isOwner) return <Navigate to="/admin" replace />

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (!supabase) {
      setError('Supabase is not configured. Add the environment variables to sign in.')
      return
    }
    setSubmitting(true)
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) {
      setError(signInError.message)
      setSubmitting(false)
      return
    }
    await verifyOwner(data.user)
    setSubmitting(false)
    navigate('/admin', { replace: true })
  }

  return (
    <main className="login-page">
      <header className="login-header"><Brand /><Link to="/"><ArrowLeft size={16} /> Back to the shop</Link></header>
      <section className="login-card">
        <div className="login-icon"><LockKeyhole size={21} /></div>
        <p className="eyebrow">Mia · private studio</p>
        <h1>Welcome back<span>.</span></h1>
        <p className="login-intro">Sign in to curate your shop and manage your collections.</p>
        {!supabase && <p className="form-alert">Add your Supabase URL and anon key in <code>.env</code> to enable owner sign-in.</p>}
        {error && <p className="form-alert" role="alert">{error}</p>}
        <form onSubmit={handleSubmit} className="admin-form login-form">
          <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="button button-dark full-button" disabled={submitting || !supabase}>{submitting ? 'Signing in…' : 'Sign in securely'}</button>
        </form>
        <p className="login-note">Owner access is verified by Supabase policies, not just this screen.</p>
      </section>
    </main>
  )
}
