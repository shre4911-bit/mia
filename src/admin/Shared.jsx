import { Link } from 'react-router-dom'

export function Brand({ compact = false }) {
  return <Link className={`brand ${compact ? 'brand-compact' : ''}`} to="/" aria-label="Mia home">mia<span>.</span></Link>
}
