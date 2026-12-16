'use strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { AdminView } from './admin/AdminView.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AdminView />
  </React.StrictMode>
);
