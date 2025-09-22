import React from 'react'
import { createRoot } from 'react-dom/client'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

function App() {
  const [columns, setColumns] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    async function fetchColumns() {
      try {
        const res = await fetch(`${BACKEND_URL}/columns`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        setColumns(data)
      } catch (e) {
        setError(String(e))
      } finally {
        setLoading(false)
      }
    }
    fetchColumns()
  }, [])

  return (
    <div style={{ fontFamily: 'sans-serif', margin: '2rem' }}>
      <h1>Colonnes du fichier</h1>
      <p>Backend: {BACKEND_URL}</p>
      {loading && <p>Chargement...</p>}
      {error && <p style={{color:'red'}}>Erreur: {error}</p>}
      {!loading && !error && (
        <ul>
          {columns.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

const root = createRoot(document.getElementById('root'))
root.render(<App />)
