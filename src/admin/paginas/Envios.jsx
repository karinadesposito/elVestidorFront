import { Navigate } from 'react-router-dom'

// La gestión de entregas se realiza desde Pedidos. Mantener la URL anterior
// como redirección para que los marcadores existentes no abran tarifas manuales.
export default function Envios() {
  return <Navigate to="/admin/pedidos" replace />
}
