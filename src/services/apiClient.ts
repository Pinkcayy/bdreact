// src/services/apiClient.ts
import { API_BASE_URL } from "../config/api";
import { useAuthStore } from "../store/authStore";

const getHeaders = (token: string | null) => ({
  "Content-Type": "application/json",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

export async function apiGet(path: string) {
  const token = useAuthStore.getState().token;

  try {
    const url = `${API_BASE_URL}${path}`;
    const res = await fetch(url, {
      headers: getHeaders(token),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        // Si no hay token o el token es inválido, redirigir al login
        if (!token || res.status === 401) {
          useAuthStore.getState().logout();
        }
        let errorMessage = res.status === 403 
          ? "No tienes permisos para acceder a este recurso. Por favor, inicia sesión nuevamente."
          : "Tu sesión ha expirado. Por favor, inicia sesión nuevamente.";
        throw new Error(errorMessage);
      }
      let errorMessage = `Error GET ${path}`;
      try {
        const text = await res.text();
        if (text) {
          // Intentar parsear como JSON para obtener mensaje más específico
          try {
            const json = JSON.parse(text);
            errorMessage = json.message || json.error || text;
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
    // Si es un error de red, proporcionar un mensaje más útil
    if (error.message === 'Network request failed' || error.message === 'Failed to fetch' || error.message?.includes('NetworkError')) {
      throw new Error(`Error de conexión: No se pudo conectar con el servidor ${API_BASE_URL}. Verifica tu conexión a internet y que el servidor esté disponible.`);
    }
    // Si el error ya tiene un mensaje útil, lanzarlo tal cual
    if (error.message && !error.message.includes('Error GET')) {
      throw error;
    }
    throw error;
  }
}

export async function apiPost(path: string, data: any) {
  const token = useAuthStore.getState().token;

  try {
    const url = `${API_BASE_URL}${path}`;
    
    // LOGS DETALLADOS
    console.log("========================================");
    console.log("🚀 API POST REQUEST");
    console.log("URL:", url);
    console.log("Token presente:", !!token);
    console.log("Datos enviados:", JSON.stringify(data, null, 2));
    console.log("========================================");
    
    const res = await fetch(url, {
      method: "POST",
      headers: getHeaders(token),
      body: JSON.stringify(data),
    });
    
    console.log("📥 RESPONSE STATUS:", res.status);
    console.log("📥 RESPONSE OK:", res.ok);

    if (!res.ok) {
      console.log("❌ ERROR EN RESPUESTA");
      console.log("Status:", res.status);
      console.log("StatusText:", res.statusText);
      
      if (res.status === 401 || res.status === 403) {
        if (!token || res.status === 401) {
          useAuthStore.getState().logout();
        }
        let errorMessage = res.status === 403 
          ? "No tienes permisos para realizar esta acción. Por favor, inicia sesión nuevamente."
          : "Tu sesión ha expirado. Por favor, inicia sesión nuevamente.";
        console.log("🔒 Error de autenticación:", errorMessage);
        throw new Error(errorMessage);
      }
      let errorMessage = `Error POST ${path}`;
      try {
        const text = await res.text();
        console.log("📄 Response text:", text);
        if (text) {
          try {
            const json = JSON.parse(text);
            console.log("📄 Response JSON:", JSON.stringify(json, null, 2));
            // El backend puede devolver el error en diferentes campos
            errorMessage = json.message || json.error || json.data || json.msg || json.errorMessage || text;
            // Si es un error interno del servidor, intentar obtener más detalles
            if (res.status === 500 && json.message) {
              errorMessage = `Error del servidor: ${json.message}`;
              // Detectar error específico de ID nulo
              if (json.message.includes("The given id must not be null") || json.message.includes("id must not be null")) {
                errorMessage = "Se está enviando idProd o idCliente nulo. Verifica que todos los productos y el cliente tengan IDs válidos.";
              }
            }
            // Si es error 400, mostrar mensaje claro
            if (res.status === 400) {
              errorMessage = `Error de validación: ${errorMessage}`;
            }
            console.log("❌ Error message final:", errorMessage);
          } catch {
            errorMessage = text || `Error ${res.status}: ${res.statusText}`;
            console.log("❌ Error (no JSON):", errorMessage);
          }
        } else {
          errorMessage = `Error ${res.status}: ${res.statusText}`;
          console.log("❌ Error (sin texto):", errorMessage);
        }
      } catch (e) {
        errorMessage = `Error ${res.status}: ${res.statusText}`;
        console.log("❌ Error al procesar respuesta:", e);
      }
      console.log("========================================");
      throw new Error(errorMessage);
    }

    const responseData = await res.json();
    console.log("✅ SUCCESS - Response data:", JSON.stringify(responseData, null, 2));
    console.log("========================================");
    return responseData;
  } catch (error: any) {
    if (error.message === 'Network request failed' || error.message === 'Failed to fetch' || error.message?.includes('NetworkError')) {
      throw new Error(`Error de conexión: No se pudo conectar con el servidor ${API_BASE_URL}. Verifica tu conexión a internet y que el servidor esté disponible.`);
    }
    if (error.message && !error.message.includes('Error POST')) {
      throw error;
    }
    throw error;
  }
}

export async function apiPut(path: string, data: any) {
  const token = useAuthStore.getState().token;

  try {
    const url = `${API_BASE_URL}${path}`;
    const res = await fetch(url, {
      method: "PUT",
      headers: getHeaders(token),
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        if (!token || res.status === 401) {
          useAuthStore.getState().logout();
        }
        let errorMessage = res.status === 403 
          ? "No tienes permisos para realizar esta acción. Por favor, inicia sesión nuevamente."
          : "Tu sesión ha expirado. Por favor, inicia sesión nuevamente.";
        throw new Error(errorMessage);
      }
      let errorMessage = `Error PUT ${path}`;
      try {
        const text = await res.text();
        if (text) {
          try {
            const json = JSON.parse(text);
            errorMessage = json.message || json.error || text;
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
    if (error.message === 'Network request failed' || error.message === 'Failed to fetch' || error.message?.includes('NetworkError')) {
      throw new Error(`Error de conexión: No se pudo conectar con el servidor ${API_BASE_URL}. Verifica tu conexión a internet y que el servidor esté disponible.`);
    }
    if (error.message && !error.message.includes('Error PUT')) {
      throw error;
    }
    throw error;
  }
}

export async function apiDelete(path: string) {
  const token = useAuthStore.getState().token;

  try {
    const url = `${API_BASE_URL}${path}`;
    
    // LOGS DETALLADOS
    console.log("========================================");
    console.log("🗑️ API DELETE REQUEST");
    console.log("URL:", url);
    console.log("Token presente:", !!token);
    console.log("========================================");
    
    const res = await fetch(url, {
      method: "DELETE",
      headers: getHeaders(token),
    });
    
    console.log("📥 DELETE RESPONSE STATUS:", res.status);
    console.log("📥 DELETE RESPONSE OK:", res.ok);

    if (!res.ok) {
      console.log("❌ ERROR EN DELETE");
      console.log("Status:", res.status);
      console.log("StatusText:", res.statusText);
      
      if (res.status === 401 || res.status === 403) {
        if (!token || res.status === 401) {
          useAuthStore.getState().logout();
        }
        let errorMessage = res.status === 403 
          ? "No tienes permisos para realizar esta acción. Por favor, inicia sesión nuevamente."
          : "Tu sesión ha expirado. Por favor, inicia sesión nuevamente.";
        console.log("🔒 Error de autenticación:", errorMessage);
        throw new Error(errorMessage);
      }
      let errorMessage = `Error DELETE ${path}`;
      try {
        const text = await res.text();
        console.log("📄 DELETE Response text:", text);
        if (text) {
          try {
            const json = JSON.parse(text);
            console.log("📄 DELETE Response JSON:", JSON.stringify(json, null, 2));
            errorMessage = json.message || json.error || text;
            console.log("❌ DELETE Error message:", errorMessage);
          } catch {
            errorMessage = text;
            console.log("❌ DELETE Error (no JSON):", errorMessage);
          }
        } else {
          errorMessage = `Error ${res.status}: ${res.statusText}`;
          console.log("❌ DELETE Error (sin texto):", errorMessage);
        }
      } catch (e) {
        errorMessage = `Error ${res.status}: ${res.statusText}`;
        console.log("❌ DELETE Error al procesar:", e);
      }
      console.log("========================================");
      throw new Error(errorMessage);
    }

    // DELETE puede no devolver contenido
    if (res.status === 204 || res.headers.get("content-length") === "0") {
      console.log("✅ DELETE SUCCESS (204 No Content)");
      console.log("========================================");
      return null;
    }

    const responseData = await res.json().catch(() => null);
    console.log("✅ DELETE SUCCESS - Response:", responseData);
    console.log("========================================");
    return responseData;
  } catch (error: any) {
    if (error.message === 'Network request failed' || error.message === 'Failed to fetch' || error.message?.includes('NetworkError')) {
      throw new Error(`Error de conexión: No se pudo conectar con el servidor ${API_BASE_URL}. Verifica tu conexión a internet y que el servidor esté disponible.`);
    }
    if (error.message && !error.message.includes('Error DELETE')) {
      throw error;
    }
    throw error;
  }
}
