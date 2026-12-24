import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Hotel Riviera Belvedere',
    short_name: 'Riviera Belvedere',
    description: 'La guida digitale del tuo soggiorno a Rimini.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fff5dd',
    theme_color: '#fff5dd',
    icons: [
      { src: '/hotel-app-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/hotel-app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/hotel-app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}