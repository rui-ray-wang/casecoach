/**
 * _app.js — Next.js app wrapper
 * This file wraps every page and loads global styles.
 */
import '../styles/globals.css'

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />
}
