// src/services/authService.ts
import { API_BASE_URL } from "../config/api";

export type LoginResponse = {
  token: string;
  user?: {
    id?: string;
    username?: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    role?: string;
  };
};

export type RegisterData = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: string;
};

export async function loginApi(
  email: string,
  password: string
): Promise<LoginResponse> {
  const body = {
    email,
    password,
  };

  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let errorMessage = "Error al iniciar sesión";
    try {
      const text = await res.text();
      if (text) {
        try {
          // Intentar parsear como JSON
          const errorJson = JSON.parse(text);
          // El backend devuelve: {success: false, message: "...", data: "Bad credentials"}
          errorMessage = errorJson.data || errorJson.message || text;
        } catch {
          // Si no es JSON, usar el texto directamente
          errorMessage = text;
        }
      } else {
        errorMessage = `Error ${res.status}: ${res.statusText}`;
      }
    } catch (e) {
      errorMessage = `Error ${res.status}: ${res.statusText}`;
    }
    throw new Error(errorMessage);
  }

  const data = (await res.json()) as LoginResponse;

  if (!data.token) {
    throw new Error("El backend no devolvió un token");
  }

  return data;
}

export async function registerApi(data: RegisterData): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    let errorMessage = "Error al registrar usuario";
    try {
      const text = await res.text();
      if (text) {
        try {
          const errorJson = JSON.parse(text);
          errorMessage = errorJson.data || errorJson.message || text;
        } catch {
          errorMessage = text;
        }
      } else {
        errorMessage = `Error ${res.status}: ${res.statusText}`;
      }
    } catch (e) {
      errorMessage = `Error ${res.status}: ${res.statusText}`;
    }
    throw new Error(errorMessage);
  }

  const response = (await res.json()) as LoginResponse;

  if (!response.token) {
    throw new Error("El backend no devolvió un token");
  }

  return response;
}

export async function getMeApi(token: string) {
  // Crear un AbortController para timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 segundos de timeout

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errorMessage = "Error al obtener información del usuario";
      try {
        const text = await res.text();
        if (text) {
          try {
            const errorJson = JSON.parse(text);
            errorMessage = errorJson.data || errorJson.message || text;
          } catch {
            errorMessage = text;
          }
        } else {
          errorMessage = `Error ${res.status}: ${res.statusText}`;
        }
      } catch (e) {
        errorMessage = `Error ${res.status}: ${res.statusText}`;
      }
      throw new Error(errorMessage);
    }

    return res.json();
  } catch (error: any) {
    clearTimeout(timeoutId);
    // Si es un error de abort (timeout), lanzar un error específico
    if (error.name === 'AbortError') {
      throw new Error("Timeout: No se pudo conectar con el servidor. Verifica tu conexión a internet.");
    }
    // Si es un error de red, proporcionar un mensaje más claro
    if (error.message === 'Network request failed' || error.message === 'Failed to fetch' || error.message?.includes('NetworkError')) {
      throw new Error("Error de conexión: No se pudo conectar con el servidor. Verifica tu conexión a internet.");
    }
    // Re-lanzar otros errores
    throw error;
  }
}
