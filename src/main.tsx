import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './lib/tidy';
import './styles/polish2.css';
import './lib/fit';
import './styles/fit.css';
import './dashboard/design/blue.css';
import './dashboard/design/blue-auth.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
