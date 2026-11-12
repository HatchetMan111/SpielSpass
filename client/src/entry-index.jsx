'use strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { StartView } from './start/StartView.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StartView />
  </React.StrictMode>
);
