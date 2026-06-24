import './styles/tokens.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/workspace.css'
import 'dockview/dist/styles/dockview.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
