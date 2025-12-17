import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { MainStackParamList } from "../navigation/AppNavigator";
import { useAuthStore } from "../store/authStore";
import { Colors } from "../constants/colors";

type Props = NativeStackScreenProps<MainStackParamList, "Perfil">;

export function ProfileScreen({}: Props) {
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    Alert.alert("Cerrar Sesión", "¿Estás seguro de cerrar sesión?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Cerrar Sesión",
        style: "destructive",
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const getRoleBadgeColor = (role?: string) => {
    if (role === "ADMIN") return "#EF4444";
    if (role === "VENDEDOR") return "#10B981";
    return "#6B7280";
  };

  const getRoleLabel = (role?: string) => {
    if (role === "ADMIN") return "Administrador";
    if (role === "VENDEDOR") return "Vendedor";
    return role || "Usuario";
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Perfil</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.infoSection}>
          <Text style={styles.label}>Nombre Completo</Text>
          <Text style={styles.value}>
            {(() => {
              if (user?.firstName && user?.lastName) {
                return `${user.firstName} ${user.lastName}`.trim();
              }
              if (user?.firstName) {
                return user.firstName.trim();
              }
              if (user?.lastName) {
                return user.lastName.trim();
              }
              if (user?.username) {
                return user.username.trim();
              }
              if (user?.email) {
                return user.email.split("@")[0].trim();
              }
              return "Usuario";
            })()}
          </Text>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.label}>Correo Electrónico</Text>
          <Text style={styles.value}>{user?.email || "N/A"}</Text>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.label}>Rol</Text>
          <View style={styles.roleContainer}>
            <View
              style={[
                styles.roleBadge,
                { backgroundColor: getRoleBadgeColor(user?.role) },
              ]}
            >
              <Text style={styles.roleBadgeText}>
                {getRoleLabel(user?.role)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>Cerrar Sesión</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    shadowColor: Colors.cardShadow,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  infoSection: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  value: {
    fontSize: 18,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  roleContainer: {
    marginTop: 8,
  },
  roleBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  roleBadgeText: {
    color: Colors.textWhite,
    fontWeight: "700",
    fontSize: 14,
  },
  logoutButton: {
    backgroundColor: Colors.error,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 16,
    shadowColor: Colors.error,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  logoutButtonText: {
    color: Colors.textWhite,
    fontWeight: "700",
    fontSize: 16,
  },
});

