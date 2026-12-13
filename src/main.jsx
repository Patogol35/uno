import React from 'react'
import ReactDOM from 'react-dom/client'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import App from './App'
import './styles.css'

const theme = createTheme({ palette: { mode: 'dark', primary: { main: '#6d8cff' }, secondary: { main: '#36d6b5' }, background: { default: '#090e1a', paper: '#111a2b' }, success: { main: '#36d6b5' }, warning: { main: '#f6b94a' }, error: { main: '#ff6b78' }, text: { primary: '#edf2ff', secondary: '#91a0ba' } }, typography: { fontFamily: 'Inter, Roboto, Arial, sans-serif', h4: { fontWeight: 750, letterSpacing: '-.04em' }, h5: { fontWeight: 700 }, button: { textTransform: 'none', fontWeight: 650 } }, shape: { borderRadius: 14 }, components: { MuiCard: { styleOverrides: { root: { backgroundImage: 'none', border: '1px solid rgba(145,160,186,.13)', boxShadow: '0 12px 32px rgba(0,0,0,.12)' } } }, MuiButton: { styleOverrides: { root: { borderRadius: 10 } } } } })

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><ThemeProvider theme={theme}><CssBaseline/><App/></ThemeProvider></React.StrictMode>)
