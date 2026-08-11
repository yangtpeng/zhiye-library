import React from 'react'
import ReactDOM from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'

// Layered builds so the `base` layer in index.css can override Mantine globals.
import '@mantine/core/styles.layer.css'
import '@mantine/dates/styles.layer.css'
import '@mantine/notifications/styles.layer.css'
import './index.css'

import App from './App.jsx'
import { theme } from './theme'
import { AuthProvider } from './auth/AuthContext.jsx'
import { AiCapabilityProvider } from './ai/AiCapabilityContext.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={theme} forceColorScheme="light">
      <Notifications position="top-right" limit={3} />
      <ModalsProvider>
        <AuthProvider>
          <AiCapabilityProvider>
            <App />
          </AiCapabilityProvider>
        </AuthProvider>
      </ModalsProvider>
    </MantineProvider>
  </React.StrictMode>,
)
