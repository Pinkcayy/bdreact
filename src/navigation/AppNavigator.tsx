import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, View, StyleSheet, TouchableOpacity, Text, Alert } from "react-native";
import { useAuthStore } from "../store/authStore";

import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ClientesScreen } from "../screens/ClientesScreen";
import { DashboardScreen } from "../screens/DashboardScreen";
import { ProductosScreen } from "../screens/ProductosScreen";
import { PedidosScreen } from "../screens/PedidosScreen";
import { FacturasScreen } from "../screens/FacturasScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { Colors } from "../constants/colors";

// Tipos de navegación
export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainStackParamList = {
  Dashboard: undefined;
  Clientes: undefined;
  Productos: undefined;
  Pedidos: undefined;
  Facturas: undefined;
  Perfil: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator
      initialRouteName="Login"
      screenOptions={{ headerShown: false }}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen
        name="Register"
        component={RegisterScreen}
        options={{ headerShown: true, title: "Crear cuenta" }}
      />
    </AuthStack.Navigator>
  );
}

function MainNavigator() {
  return (
    <MainStack.Navigator
      initialRouteName="Dashboard"
      screenOptions={({ navigation, route }) => ({
        headerStyle: { backgroundColor: Colors.primary },
        headerTintColor: Colors.textWhite,
        headerTitleStyle: { fontWeight: "700", color: Colors.textWhite },
        headerLeft: route.name !== "Dashboard" ? () => (
          <TouchableOpacity
            onPress={() => navigation.navigate("Dashboard")}
            style={{ marginLeft: 16 }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "600" }}>🏠 Inicio</Text>
          </TouchableOpacity>
        ) : undefined,
        headerRight: () => {
          // En Dashboard mostrar "Cerrar sesión", en otras pantallas mostrar "Menú"
          if (route.name === "Dashboard") {
            return (
              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    "Cerrar sesión",
                    "¿Estás seguro de que deseas cerrar sesión?",
                    [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Cerrar sesión",
                        style: "destructive",
                        onPress: () => useAuthStore.getState().logout(),
                      },
                    ]
                  );
                }}
                style={{ marginRight: 16 }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "600" }}>Cerrar sesión</Text>
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  "Menú de Navegación",
                  "Selecciona una opción:",
                  [
                    { text: "Cancelar", style: "cancel" },
                    {
                      text: "Dashboard",
                      onPress: () => navigation.navigate("Dashboard"),
                    },
                    {
                      text: "Clientes",
                      onPress: () => navigation.navigate("Clientes"),
                    },
                    {
                      text: "Productos",
                      onPress: () => navigation.navigate("Productos"),
                    },
                    {
                      text: "Pedidos",
                      onPress: () => navigation.navigate("Pedidos"),
                    },
                    {
                      text: "Facturas",
                      onPress: () => navigation.navigate("Facturas"),
                    },
                    {
                      text: "Perfil",
                      onPress: () => navigation.navigate("Perfil"),
                    },
                  ]
                );
              }}
              style={{ marginRight: 16 }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "600" }}>☰ Menú</Text>
            </TouchableOpacity>
          );
        },
      })}
    >
      <MainStack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: "Dashboard" }}
      />
      <MainStack.Screen
        name="Clientes"
        component={ClientesScreen}
        options={{ title: "Clientes" }}
      />
      <MainStack.Screen
        name="Productos"
        component={ProductosScreen}
        options={{ title: "Productos" }}
      />
      <MainStack.Screen
        name="Pedidos"
        component={PedidosScreen}
        options={{ title: "Pedidos" }}
      />
      <MainStack.Screen
        name="Facturas"
        component={FacturasScreen}
        options={{ title: "Facturas" }}
      />
      <MainStack.Screen
        name="Perfil"
        component={ProfileScreen}
        options={{ title: "Perfil" }}
      />
    </MainStack.Navigator>
  );
}

export function AppNavigator() {
  const { token, isInitialized } = useAuthStore();

  if (!isInitialized) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {token ? <MainNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
});
