import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getMeApi } from "../services/authService";

export type UserInfo = {
  id?: string;
  username?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
};

type AuthState = {
  token: string | null;
  user: UserInfo | null;
  isLoading: boolean;
  isInitialized: boolean;
  login: (token: string, user?: UserInfo) => Promise<void>;
  logout: () => Promise<void>;
  setLoading: (value: boolean) => void;
  initialize: () => Promise<void>;
};

const STORAGE_KEYS = {
  TOKEN: "@SalesMaster:token",
  USER: "@SalesMaster:user",
};

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isLoading: false,
  isInitialized: false,

  login: async (token, user) => {
    await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, token);
    if (user) {
      await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    }
    set({
      token,
      user: user ?? null,
      isLoading: false,
    });
  },

  logout: async () => {
    await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
    await AsyncStorage.removeItem(STORAGE_KEYS.USER);
    set({
      token: null,
      user: null,
      isLoading: false,
    });
  },

  setLoading: (value) => set({ isLoading: value }),

  initialize: async () => {
    try {
      const [token, userStr] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.TOKEN),
        AsyncStorage.getItem(STORAGE_KEYS.USER),
      ]);

      if (token) {
        // Validar el token haciendo una petición de prueba con timeout
        try {
          const meData = await getMeApi(token);
          // Si la petición es exitosa, el token es válido
          let user = userStr ? JSON.parse(userStr) : null;
          
          // Normalizar los campos del usuario desde meData (prioridad) o user guardado
          const normalizedUser = {
            id: meData.id || meData._id || user?.id,
            email: meData.email || user?.email,
            firstName: meData.firstName || meData.firstname || meData.first_name || user?.firstName || "",
            lastName: meData.lastName || meData.lastname || meData.last_name || user?.lastName || "",
            username: meData.username || meData.userName || user?.username || meData.email?.split("@")[0] || "",
            role: meData.role || meData.roles?.[0] || user?.role,
          };
          
          await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(normalizedUser));
          
          // Usar el usuario normalizado
          user = normalizedUser;
          
          // Token válido, establecer el estado
          set({
            token,
            user: user ?? null,
            isInitialized: true,
          });
        } catch (meError: any) {
          console.log("Token inválido, expirado o error de conexión, limpiando sesión:", meError?.message || meError);
          // Limpiar el token y usuario almacenados
          await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
          await AsyncStorage.removeItem(STORAGE_KEYS.USER);
          // Siempre establecer isInitialized en true para mostrar la pantalla de login
          set({
            token: null,
            user: null,
            isInitialized: true,
          });
        }
      } else {
        // No hay token, establecer estado inicial
        set({ 
          token: null,
          user: null,
          isInitialized: true 
        });
      }
    } catch (error: any) {
      console.error("Error initializing auth:", error);
      // En caso de error, limpiar todo y mostrar login
      try {
        await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
        await AsyncStorage.removeItem(STORAGE_KEYS.USER);
      } catch (storageError) {
        console.error("Error limpiando storage:", storageError);
      }
      // IMPORTANTE: Siempre establecer isInitialized en true para evitar pantalla de carga infinita
      set({ 
        token: null,
        user: null,
        isInitialized: true 
      });
    }
  },
}));
