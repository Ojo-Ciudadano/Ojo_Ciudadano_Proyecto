
import { Outlet } from 'react-router-dom'
import { Navbar } from './Navbar'
import { useNotificaciones } from '../../hooks/useNotificaciones'
import './AppLayout.css'

export function AppLayout() {
  const notificaciones = useNotificaciones()

  return (
    <div className="web-shell">
      <Navbar noLeidas={notificaciones.noLeidas} />

      <div className="web-main">
        <Outlet context={notificaciones} />
      </div>
    </div>
  )
}
