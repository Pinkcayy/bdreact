import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "../navigation/AppNavigator";
import { useAuth } from "../context/AuthContext";
import { loginApi, getMeApi } from "../services/authService";
import { Colors } from "../constants/colors";

type Props = NativeStackScreenProps<AuthStackParamList, "Login">;

export function LoginScreen({ navigation }: Props) {
  const { login, isLoading, setLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const handleLogin = async () => {
    const newErrors: { email?: string; password?: string } = {};

    if (!email.trim()) {
      newErrors.email = "El email es requerido";
    } else if (!email.includes("@gmail.com")) {
      newErrors.email = "El email debe ser de gmail.com";
    } else {
      const emailParts = email.split("@");
      if (emailParts.length !== 2 || emailParts[1] !== "gmail.com") {
        newErrors.email = "El email debe ser de gmail.com";
      } else {
        const emailLocal = emailParts[0];
        if (emailLocal.length === 0) {
          newErrors.email = "El email debe tener al menos un carácter antes de @gmail.com";
        } else if (!/^[a-zA-Z0-9]+$/.test(emailLocal)) {
          newErrors.email = "El email solo puede contener letras y números antes de @gmail.com";
        }
      }
    }

    if (!password.trim()) {
      newErrors.password = "La contraseña es requerida";
    } else if (password.length < 6 || password.length > 32) {
      newErrors.password = "La contraseña debe tener entre 6 y 32 caracteres";
    } else if (!/^[a-zA-Z0-9]+$/.test(password)) {
      newErrors.password = "La contraseña solo puede contener letras y números";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    try {
      setLoading(true);
      const data = await loginApi(email, password);
      
      // Normalizar datos del usuario de la respuesta del login
      let userData = data.user;
      if (!userData || !userData.email) {
        // Si no vienen datos del usuario, crear un objeto básico
        // No hacer llamada adicional a /me para evitar lentitud
        userData = {
          email: email,
          firstName: userData?.firstName || "",
          lastName: userData?.lastName || "",
          username: userData?.username || email.split("@")[0] || "",
          role: userData?.role,
        };
      }
      
      await login(data.token, userData);
      setLoading(false);
      // La navegación se manejará automáticamente por el AuthNavigator
    } catch (error: any) {
      console.error("Error en login:", error);
      setLoading(false);
      
      // Extraer mensaje de error más amigable
      let errorMessage = "No se pudo conectar con el servidor.";
      if (error?.message) {
        errorMessage = error.message;
        // Si el mensaje contiene "Bad credentials", mostrar un mensaje más claro
        if (errorMessage.toLowerCase().includes("bad credentials") || 
            errorMessage.toLowerCase().includes("credenciales")) {
          errorMessage = "Email o contraseña incorrectos. Por favor, verifica tus credenciales.";
        }
      }
      
      Alert.alert("Error al iniciar sesión", errorMessage);
    }
  };

  const goToRegister = () => {
    navigation.navigate("Register");
  };

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.appTitle}>SalesMaster PRO</Text>
        <Text style={styles.subtitle}>Sistema Integral de Gestión de Ventas</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, errors.email && styles.inputError]}
            placeholder="Ej: juanperez123@gmail.com"
            placeholderTextColor="#999"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (errors.email) setErrors({ ...errors, email: undefined });
            }}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={[styles.input, errors.password && styles.inputError]}
            placeholder="Ej: password123"
            placeholderTextColor="#999"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errors.password) setErrors({ ...errors, password: undefined });
            }}
            secureTextEntry
          />
          {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 24 }} />
        ) : (
          <>
            <TouchableOpacity style={styles.mainButton} onPress={handleLogin}>
              <Text style={styles.mainButtonText}>Iniciar sesión</Text>
            </TouchableOpacity>

            <View style={styles.registerContainer}>
              <Text style={styles.registerText}>¿No tienes una cuenta? </Text>
              <TouchableOpacity onPress={goToRegister}>
                <Text style={styles.registerLink}>Crear cuenta</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 32,
    shadowColor: Colors.cardShadow,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: "700",
    color: Colors.primary,
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: Colors.textSecondary,
    marginBottom: 32,
    textAlign: "center",
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 8,
    fontWeight: "500",
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.textPrimary,
    backgroundColor: Colors.backgroundLight,
  },
  inputError: {
    borderColor: Colors.error,
    borderWidth: 2,
  },
  errorText: {
    color: Colors.error,
    fontSize: 12,
    marginTop: 4,
  },
  mainButton: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: Colors.primaryDark,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  mainButtonText: {
    color: Colors.textWhite,
    fontWeight: "600",
    fontSize: 16,
  },
  registerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    alignItems: "center",
  },
  registerText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  registerLink: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: "600",
  },
});
