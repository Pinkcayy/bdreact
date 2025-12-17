import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  Platform,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "../navigation/AppNavigator";
import { useAuth } from "../context/AuthContext";
import { registerApi } from "../services/authService";
import { Colors } from "../constants/colors";

type Props = NativeStackScreenProps<AuthStackParamList, "Register">;

export function RegisterScreen({ navigation }: Props) {
  const { login, isLoading, setLoading } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "VENDEDOR">("ADMIN");
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
  }>({});

  const validateForm = (): boolean => {
    const newErrors: {
      firstName?: string;
      lastName?: string;
      email?: string;
      password?: string;
    } = {};

    // Validación de nombre y apellido: solo letras y espacios
    const nombreRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;
    if (!firstName.trim()) {
      newErrors.firstName = "El nombre es requerido";
    } else if (!nombreRegex.test(firstName.trim())) {
      newErrors.firstName = "El nombre solo puede contener letras y espacios";
    }

    if (!lastName.trim()) {
      newErrors.lastName = "El apellido es requerido";
    } else if (!nombreRegex.test(lastName.trim())) {
      newErrors.lastName = "El apellido solo puede contener letras y espacios";
    }

    // Validación de email: solo gmail.com, parte local solo letras y números
    if (!email.trim()) {
      newErrors.email = "El email es requerido";
    } else if (!email.includes("@gmail.com")) {
      newErrors.email = "El email debe ser de gmail.com";
    } else {
      const emailParts = email.split("@");
      if (emailParts.length !== 2 || emailParts[1] !== "gmail.com") {
        newErrors.email = "El email debe ser de gmail.com";
      } else {
        // Validar que la parte local (antes del @) solo contenga letras y números
        const localPart = emailParts[0];
        if (!/^[a-zA-Z0-9]+$/.test(localPart)) {
          newErrors.email = "El email solo puede contener letras y números antes de @gmail.com";
        }
        if (localPart.length === 0) {
          newErrors.email = "El email debe tener al menos un carácter antes de @gmail.com";
        }
      }
    }

    // Validación de password: 6-32 caracteres, letras y números
    if (!password) {
      newErrors.password = "La contraseña es requerida";
    } else if (password.length < 6 || password.length > 32) {
      newErrors.password = "La contraseña debe tener entre 6 y 32 caracteres";
    } else if (!/^[a-zA-Z0-9]+$/.test(password)) {
      newErrors.password = "La contraseña solo puede contener letras y números";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      const data = await registerApi({
        firstName,
        lastName,
        email,
        password,
        role,
      });
      await login(data.token, data.user);
      setLoading(false);
      // La navegación se manejará automáticamente
    } catch (error: any) {
      console.error(error);
      setLoading(false);
      Alert.alert(
        "Error al registrar",
        error?.message || "No se pudo crear la cuenta."
      );
    }
  };

  const goToLogin = () => {
    navigation.navigate("Login");
  };

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.title}>Registro</Text>
        <Text style={styles.subtitle}>
          Crea tu cuenta en SalesMaster PRO
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>First Name</Text>
          <TextInput
            style={[styles.input, errors.firstName && styles.inputError]}
            placeholder="Ej: Juan"
            placeholderTextColor="#999"
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              if (errors.firstName) {
                setErrors({ ...errors, firstName: undefined });
              }
            }}
            autoCapitalize="words"
          />
          {errors.firstName && (
            <Text style={styles.errorText}>{errors.firstName}</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Last Name</Text>
          <TextInput
            style={[styles.input, errors.lastName && styles.inputError]}
            placeholder="Ej: Pérez"
            placeholderTextColor="#999"
            value={lastName}
            onChangeText={(text) => {
              setLastName(text);
              if (errors.lastName) {
                setErrors({ ...errors, lastName: undefined });
              }
            }}
            autoCapitalize="words"
          />
          {errors.lastName && (
            <Text style={styles.errorText}>{errors.lastName}</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, errors.email && styles.inputError]}
            placeholder="Ej: juanperez123@gmail.com"
            placeholderTextColor="#999"
            value={email}
            onChangeText={(text) => {
              // Filtrar solo letras, números y @gmail.com mientras escribe
              // Permitir escribir normalmente pero validar al final
              setEmail(text);
              if (errors.email) {
                setErrors({ ...errors, email: undefined });
              }
            }}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
          {errors.email && (
            <Text style={styles.errorText}>{errors.email}</Text>
          )}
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
              if (errors.password) {
                setErrors({ ...errors, password: undefined });
              }
            }}
            secureTextEntry
          />
          {errors.password && (
            <Text style={styles.errorText}>{errors.password}</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Role</Text>
          <View style={styles.roleContainer}>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === "ADMIN" && styles.roleButtonActive,
              ]}
              onPress={() => setRole("ADMIN")}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  role === "ADMIN" && styles.roleButtonTextActive,
                ]}
              >
                ADMIN
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === "VENDEDOR" && styles.roleButtonActive,
              ]}
              onPress={() => setRole("VENDEDOR")}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  role === "VENDEDOR" && styles.roleButtonTextActive,
                ]}
              >
                VENDEDOR
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 24 }} />
        ) : (
          <>
            <TouchableOpacity style={styles.mainButton} onPress={handleRegister}>
              <Text style={styles.mainButtonText}>Registrar</Text>
            </TouchableOpacity>

            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>¿Ya tienes una cuenta? </Text>
              <TouchableOpacity onPress={goToLogin}>
                <Text style={styles.loginLink}>Iniciar sesión</Text>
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
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: Colors.primary,
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: Colors.textSecondary,
    marginBottom: 24,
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
  },
  errorText: {
    fontSize: 12,
    color: Colors.error,
    marginTop: 4,
    marginLeft: 4,
  },
  roleContainer: {
    flexDirection: "row",
    gap: 12,
  },
  roleButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: Colors.backgroundLight,
  },
  roleButtonActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight + "20",
  },
  roleButtonText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  roleButtonTextActive: {
    color: Colors.primary,
    fontWeight: "600",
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
  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    alignItems: "center",
  },
  loginText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  loginLink: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: "600",
  },
});
