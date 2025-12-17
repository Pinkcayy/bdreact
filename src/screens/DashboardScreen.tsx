import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { MainStackParamList } from "../navigation/AppNavigator";
import { apiGet } from "../services/apiClient";
import { clienteService } from "../services/clienteService";
import { productoService } from "../services/productoService";
import { pedidoService } from "../services/pedidoService";
import { facturaService } from "../services/facturaService";
import { Colors } from "../constants/colors";
import { useAuthStore } from "../store/authStore";

type Props = NativeStackScreenProps<MainStackParamList, "Dashboard">;

// Iconos simples usando texto
const IconText = {
  Dashboard: "📊",
  Clientes: "👥",
  Productos: "📦",
  Pedidos: "🛒",
  Facturas: "📄",
  Perfil: "👤",
};

type Stats = {
  clientes: number;
  productos: number;
  pedidos: number;
  facturas: number;
};

type TopCliente = {
  id: number;
  nombre: string;
  totalGastado: number;
  numPedidos: number;
};

type TopProducto = {
  id: number;
  nombre: string;
  cantidadVendida: number;
};

export function DashboardScreen({ navigation }: Props) {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<Stats>({
    clientes: 0,
    productos: 0,
    pedidos: 0,
    facturas: 0,
  });
  const [topClientes, setTopClientes] = useState<TopCliente[]>([]);
  const [topProductos, setTopProductos] = useState<TopProducto[]>([]);
  const [totalVentasMes, setTotalVentasMes] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const token = useAuthStore.getState().token;
      
      // Verificar si hay token antes de hacer las peticiones
      if (!token) {
        Alert.alert(
          "Sesión expirada",
          "Por favor, inicia sesión nuevamente para continuar.",
          [
            {
              text: "OK",
              onPress: () => {
                useAuthStore.getState().logout();
              },
            },
          ]
        );
        return;
      }

      const [clientes, productos, pedidos, facturas] = await Promise.all([
        clienteService.listClientes(),
        productoService.listProductos(),
        pedidoService.listPedidos(),
        facturaService.listFacturas(),
      ]);

      setStats({
        clientes: Array.isArray(clientes) ? clientes.length : 0,
        productos: Array.isArray(productos) ? productos.length : 0,
        pedidos: Array.isArray(pedidos) ? pedidos.length : 0,
        facturas: Array.isArray(facturas) ? facturas.length : 0,
      });

      // Calcular top clientes
      if (Array.isArray(pedidos) && Array.isArray(facturas)) {
        const clienteTotales: Record<number, { total: number; pedidos: number }> = {};
        
        facturas.forEach((factura: any) => {
          const pedido = pedidos.find((p: any) => p.id === factura.idPedido);
          if (pedido && pedido.idCliente) {
            if (!clienteTotales[pedido.idCliente]) {
              clienteTotales[pedido.idCliente] = { total: 0, pedidos: 0 };
            }
            clienteTotales[pedido.idCliente].total += factura.total || 0;
            clienteTotales[pedido.idCliente].pedidos += 1;
          }
        });

        const topClientesData = Object.entries(clienteTotales)
          .map(([id, data]) => ({
            id: Number(id),
            nombre: clientes.find((c: any) => c.id === Number(id))?.nombre || `Cliente ${id}`,
            totalGastado: data.total,
            numPedidos: data.pedidos,
          }))
          .sort((a, b) => b.totalGastado - a.totalGastado)
          .slice(0, 5);

        setTopClientes(topClientesData);
      }

      // Calcular top productos
      if (Array.isArray(pedidos)) {
        const productoCantidades: Record<number, number> = {};
        
        pedidos.forEach((pedido: any) => {
          if (pedido.productos && Array.isArray(pedido.productos)) {
            pedido.productos.forEach((item: any) => {
              if (!productoCantidades[item.idProd]) {
                productoCantidades[item.idProd] = 0;
              }
              productoCantidades[item.idProd] += item.cantidad || 0;
            });
          }
        });

        const topProductosData = Object.entries(productoCantidades)
          .map(([id, cantidad]) => ({
            id: Number(id),
            nombre: productos.find((p: any) => p.id === Number(id))?.nombre || `Producto ${id}`,
            cantidadVendida: cantidad,
          }))
          .sort((a, b) => b.cantidadVendida - a.cantidadVendida)
          .slice(0, 5);

        setTopProductos(topProductosData);
      }

      // Calcular total ventas del mes
      if (Array.isArray(facturas)) {
        const mesActual = new Date().getMonth();
        const añoActual = new Date().getFullYear();
        
        const ventasMes = facturas
          .filter((factura: any) => {
            const fechaFactura = new Date(factura.fecha);
            return fechaFactura.getMonth() === mesActual && fechaFactura.getFullYear() === añoActual;
          })
          .reduce((sum: number, factura: any) => sum + (factura.total || 0), 0);
        
        setTotalVentasMes(ventasMes);
      }
    } catch (error: any) {
      console.error("Error cargando dashboard:", error);
      const errorMessage = error?.message || "No se pudieron cargar los datos del dashboard";
      
      // Si el error indica que necesita autenticación, no mostrar alerta adicional
      // porque el apiClient ya maneja el logout
      if (!errorMessage.includes("sesión") && !errorMessage.includes("permisos")) {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }


  const userName = user?.firstName && user?.lastName 
    ? `${user.firstName} ${user.lastName}`.trim()
    : (user?.username || user?.firstName || "User Default").trim();
  const userEmail = (user?.email || "karen@gmail.com").trim();
  const userRole = (user?.role || "ADMIN").trim();

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Información del usuario */}
        <View style={styles.userSection}>
          <Text style={styles.greeting}>Hola, {userName.toLowerCase()}</Text>
          <Text style={styles.userEmail}>{userEmail}</Text>
          <View style={styles.roleButton}>
            <Text style={styles.roleText}>{userRole}</Text>
          </View>
        </View>

        {/* Sección Módulos */}
        <Text style={styles.modulesTitle}>Módulos</Text>
        <View style={styles.modulesGrid}>
          <TouchableOpacity
            style={[styles.moduleButton, styles.moduleClientes]}
            onPress={() => navigation.navigate("Clientes")}
          >
            <Text style={styles.moduleIcon}>👥</Text>
            <Text style={[styles.moduleLabel, styles.moduleLabelClientes]}>Clientes</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.moduleButton, styles.moduleProductos]}
            onPress={() => navigation.navigate("Productos")}
          >
            <Text style={styles.moduleIcon}>📦</Text>
            <Text style={[styles.moduleLabel, styles.moduleLabelProductos]}>Productos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.moduleButton, styles.modulePedidos]}
            onPress={() => navigation.navigate("Pedidos")}
          >
            <Text style={styles.moduleIcon}>🛒</Text>
            <Text style={[styles.moduleLabel, styles.moduleLabelPedidos]}>Pedidos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.moduleButton, styles.moduleFacturas]}
            onPress={() => navigation.navigate("Facturas")}
          >
            <Text style={styles.moduleIcon}>📄</Text>
            <Text style={[styles.moduleLabel, styles.moduleLabelFacturas]}>Facturas</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundLight,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  userSection: {
    marginBottom: 24,
  },
  greeting: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  userEmail: {
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  roleButton: {
    alignSelf: "flex-start",
    backgroundColor: Colors.backgroundDark,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textPrimary,
    textTransform: "uppercase",
  },
  modulesTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  modulesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    justifyContent: "space-between",
  },
  moduleButton: {
    width: "47%",
    aspectRatio: 1,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  moduleClientes: {
    backgroundColor: "#E3F2FD", // Azul claro
  },
  moduleProductos: {
    backgroundColor: "#E8F5E9", // Verde claro
  },
  modulePedidos: {
    backgroundColor: "#FFE0B2", // Naranja/durazno claro (más cálido)
  },
  moduleFacturas: {
    backgroundColor: "#E1BEE7", // Morado claro
  },
  moduleIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  moduleLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  moduleLabelClientes: {
    color: "#1976D2", // Azul
  },
  moduleLabelProductos: {
    color: "#388E3C", // Verde
  },
  moduleLabelPedidos: {
    color: "#F57C00", // Naranja
  },
  moduleLabelFacturas: {
    color: "#7B1FA2", // Morado
  },
});

