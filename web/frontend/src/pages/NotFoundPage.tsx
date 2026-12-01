import { Link } from 'react-router-dom'
import { Box, Typography, Container } from '@mui/material'

export function NotFoundPage() {
  return (
    <Container maxWidth="sm">
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="h1" color="primary" gutterBottom>
          404
        </Typography>
        <Typography variant="h5" gutterBottom>
          Página no encontrada
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          La página que buscas no existe o fue movida.
        </Typography>
        <Link className="ui-btn ui-btn--primary" to="/">
          Volver al inicio
        </Link>
      </Box>
    </Container>
  )
}
