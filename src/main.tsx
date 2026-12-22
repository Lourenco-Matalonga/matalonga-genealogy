import '@fontsource-variable/fraunces';
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/martian-mono';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { useStore } from './state/store';
import { startUrlSync } from './state/url';

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) useStore.setState({ motion: false });
startUrlSync();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
