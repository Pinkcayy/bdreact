// src/config/api.ts
export const API_BASE_URL =
  "https://proyectoventas-basedatos-backend.onrender.com";

// Helper para armar URLs
export const apiUrl = (path: string) => `${API_BASE_URL}${path}`;
