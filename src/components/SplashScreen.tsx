import { useEffect, useRef, useState } from 'react'

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const done = useRef(onDone)
  useEffect(() => {
    const fade = setTimeout(() => setLeaving(true), 750)
    const end = setTimeout(() => done.current(), 1050)
    return () => { clearTimeout(fade); clearTimeout(end) }
  }, [])
  return <div className={`splash${leaving ? ' leaving' : ''}`}><img src="/logo.png" alt="" /></div>
}

export function LoadingScreen({ label }: { label?: string }) {
  return (
    <div className="splash" role="status">
      <div><img src="/logo.png" alt="" /><p>{label ?? <span className="visually-hidden">Chargement</span>}</p></div>
    </div>
  )
}
