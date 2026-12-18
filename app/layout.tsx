import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
export const metadata = {
  title: 'Umbría · Bosque de Ceniza',
  description: 'Incursión local en el bosque de Ceniza.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
