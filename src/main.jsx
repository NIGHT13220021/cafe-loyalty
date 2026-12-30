import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Register from './pages/Register';
import Admin from './pages/Admin';
import Dashboard from './pages/Dashboard';
import './style.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/r/:slug" element={<Register />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Dashboard />} />
    </Routes>
  </BrowserRouter>
);