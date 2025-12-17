import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Modal,
  ScrollView,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { MainStackParamList } from "../navigation/AppNavigator";
import { facturaService, Factura } from "../services/facturaService";
import { pedidoService } from "../services/pedidoService";
import { apiGet } from "../services/apiClient";
import { Colors } from "../constants/colors";
import { useAuthStore } from "../store/authStore";

type Props = NativeStackScreenProps<MainStackParamList, "Facturas">;

type FacturaWithDetails = Factura & {
  pedidoId?: number;
  total?: number;
};

export function FacturasScreen({ navigation }: Props) {
  const [facturas, setFacturas] = useState<FacturaWithDetails[]>([]);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedFactura, setSelectedFactura] = useState<FacturaWithDetails | null>(null);
  const [formData, setFormData] = useState({
    idPedido: "",
    fecha: new Date().toISOString().split("T")[0],
    nro: "",
  });
  const [errors, setErrors] = useState<{ idPedido?: string; fecha?: string; nro?: string }>({});
  const [pedidoSeleccionadoNombre, setPedidoSeleccionadoNombre] = useState<string>("");
  const [showPedidoModal, setShowPedidoModal] = useState(false);
  const [editingFactura, setEditingFactura] = useState<FacturaWithDetails | null>(null);

  useEffect(() => {
    loadData();
    const unsubscribe = navigation.addListener("focus", () => {
      loadData();
    });
    return unsubscribe;
  }, [navigation]);

  const loadData = async () => {
    try {
      setLoading(true);
      const token = useAuthStore.getState().token;
      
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

      // Cargar datos del servidor
      const [facturasData, pedidosData, clientesData, productosData] = await Promise.all([
        facturaService.listFacturas(),
        pedidoService.listPedidos(),
        apiGet("/api/clientes").catch(() => []), // Cargar clientes para calcular nombres
        apiGet("/api/productos").catch(() => []), // Cargar productos para calcular totales
      ]);

      const facturasArray = Array.isArray(facturasData) ? facturasData : [];
      const pedidosArray = Array.isArray(pedidosData) ? pedidosData : [];
      const clientesArray = Array.isArray(clientesData) ? clientesData : [];
      const productosArray = Array.isArray(productosData) ? productosData : [];

      // Normalizar clientes y productos
      const clientesNormalizados = clientesArray.map((c: any) => {
        const clienteId = (c as any).idCliente !== undefined ? (c as any).idCliente : c.id;
        return {
          ...c,
          id: Number(clienteId) || clienteId,
        };
      });
      const productosNormalizados = productosArray.map((p: any) => ({
        ...p,
        id: Number(p.id) || p.id,
        precio: Number(p.precio) || 0,
      }));

      // Procesar pedidos del servidor (agregar clienteNombre y total si no están)
      const pedidosWithDetails = pedidosArray.map((pedido: any) => {
        const clienteId = Number(pedido.idCliente);
        const cliente = clientesNormalizados.find((c) => Number(c.id) === clienteId);
        let total = pedido.total || 0;
        
        // Si no tiene total, calcularlo
        if (total === 0 && pedido.productos && Array.isArray(pedido.productos)) {
          pedido.productos.forEach((item: any) => {
            const prodId = Number(item.idProd);
            const cantidad = Number(item.cantidad || 0);
            const producto = productosNormalizados.find((p) => Number(p.id) === prodId);
            if (producto && producto.precio) {
              total += Number(producto.precio) * cantidad;
            }
          });
        }
        
        return {
          ...pedido,
          clienteNombre: pedido.clienteNombre || cliente?.nombre || `Cliente ${clienteId}`,
          total: total,
        };
      });

      const todosLosPedidos = pedidosWithDetails;

      // Procesar facturas del servidor
      const facturasWithDetails = facturasArray.map((factura: any) => {
        // Formatear fecha si viene con timestamp completo
        let fechaFormateada = factura.fecha;
        if (fechaFormateada && typeof fechaFormateada === 'string' && fechaFormateada.includes("T")) {
          fechaFormateada = fechaFormateada.split("T")[0];
        }
        
        return {
          ...factura,
          fecha: fechaFormateada,
        };
      });

      const todasLasFacturas = facturasWithDetails;
      
      // Ordenar por fecha (más recientes primero)
      todasLasFacturas.sort((a: any, b: any) => {
        const fechaA = new Date(a.fecha).getTime();
        const fechaB = new Date(b.fecha).getTime();
        return fechaB - fechaA;
      });

      console.log("📦 Facturas cargadas:", todasLasFacturas.length);
      
      setPedidos(todosLosPedidos);
      setFacturas(todasLasFacturas);
    } catch (e: any) {
      console.error("Error cargando facturas:", e);
      const errorMessage = e?.message || "No se pudieron cargar las facturas";
      
      if (!errorMessage.includes("sesión") && !errorMessage.includes("permisos")) {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  // Filtrar pedidos sin factura
  const pedidosSinFactura = pedidos.filter((p) => {
    const pedidoId = p.idPedido || p.id;
    return !facturas.some((f) => {
      const facturaPedidoId = f.idPedido;
      return facturaPedidoId === pedidoId;
    });
  });

  // Función para generar el siguiente número de factura
  const generarSiguienteNro = (facturasExistentes: FacturaWithDetails[]): string => {
    let maxNum = 0;
    
    facturasExistentes.forEach((f) => {
      if (f.nro) {
        // Buscar número en formato "FAC-000001" o solo "1"
        const match = f.nro.match(/FAC-(\d+)/i) || f.nro.match(/^(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxNum) {
            maxNum = num;
          }
        }
      }
    });
    
    const siguienteNum = maxNum + 1;
    return `FAC-${String(siguienteNum).padStart(6, '0')}`;
  };

  const validateForm = (): boolean => {
    const newErrors: { idPedido?: string; fecha?: string; nro?: string } = {};

    if (!formData.idPedido) {
      newErrors.idPedido = "El pedido es requerido";
    } else {
      // Validar que el pedido tenga total > 0
      const pedidoSeleccionado = pedidos.find((p) => {
        const pedidoIdServidor = (p as any).idServidor || p.id;
        const pedidoIdLocal = (p as any).idLocal;
        return String(pedidoIdServidor) === String(formData.idPedido) || 
               String(pedidoIdLocal) === String(formData.idPedido);
      });
      
      if (pedidoSeleccionado) {
        const totalPedido = (pedidoSeleccionado as any).total || 0;
        if (totalPedido <= 0) {
          newErrors.idPedido = "El pedido seleccionado debe tener un total mayor a 0";
        }
      }
    }

    const hoy = new Date().toISOString().split("T")[0];
    if (!formData.fecha) {
      newErrors.fecha = "La fecha es requerida";
    } else if (formData.fecha !== hoy) {
      newErrors.fecha = "La fecha debe ser el día de hoy";
    }

    // Validar nro si se proporciona
    if (formData.nro && formData.nro.trim()) {
      const nroTrim = formData.nro.trim();
      
      // Validar longitud
      if (nroTrim.length < 1 || nroTrim.length > 20) {
        newErrors.nro = "El número de factura debe tener entre 1 y 20 caracteres";
      }
      
      // Validar que no tenga espacios
      if (nroTrim.includes(" ")) {
        newErrors.nro = "El número de factura no puede contener espacios";
      }
      
      // Validar formato: solo letras, números, puntos y guiones
      if (!/^[a-zA-Z0-9.\-]+$/.test(nroTrim)) {
        newErrors.nro = "El número de factura solo puede contener letras, números, puntos y guiones";
      }
      
      // Validar que no inicie o termine con - o .
      if (nroTrim.startsWith("-") || nroTrim.startsWith(".") || 
          nroTrim.endsWith("-") || nroTrim.endsWith(".")) {
        newErrors.nro = "El número de factura no puede iniciar o terminar con - o .";
      }
      
      // Validar duplicado
      const existeDuplicado = facturas.some((f) => {
        const facturaId = f.idFactura || f.id;
        const editingId = editingFactura?.idFactura || editingFactura?.id;
        return f.nro && f.nro.trim().toLowerCase() === nroTrim.toLowerCase() && 
               facturaId !== editingId; // Excluir la factura actual si se está editando
      });
      if (existeDuplicado) {
        newErrors.nro = "Ya existe una factura con este número";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      console.log("=== INTENTANDO GUARDAR FACTURA ===");
      console.log("formData.idPedido:", formData.idPedido);
      console.log("pedidoSeleccionadoNombre:", pedidoSeleccionadoNombre);
      
      // Buscar el pedido seleccionado
      const pedidoSeleccionado = pedidos.find((p) => {
        const pedidoId = p.idPedido || p.id;
        return pedidoId && String(pedidoId) === String(formData.idPedido);
      });
      
      if (!pedidoSeleccionado) {
        Alert.alert("Error", "No se pudo encontrar el pedido seleccionado. Por favor, selecciona el pedido nuevamente.");
        return;
      }
      
      const pedidoId = pedidoSeleccionado.idPedido || pedidoSeleccionado.id;
      const totalPedido = (pedidoSeleccionado as any).total || 0;
      
      // Validar que el pedido tenga total > 0
      if (totalPedido <= 0) {
        Alert.alert("Error", "El pedido seleccionado debe tener un total mayor a 0");
        return;
      }
      
      const idPedidoParaFactura = Number(pedidoId);
      
      if (isNaN(idPedidoParaFactura) || idPedidoParaFactura <= 0) {
        Alert.alert("Error", "No se pudo determinar el ID del pedido.");
        return;
      }
      
      // Generar nro automáticamente si no se proporciona
      let nroFactura = formData.nro?.trim() || "";
      if (!nroFactura) {
        nroFactura = generarSiguienteNro(facturas);
        console.log("📝 Nro de factura generado automáticamente:", nroFactura);
      }
      
      // Formatear fecha como YYYY-MM-DDT00:00:00 (formato requerido por la API)
      const fechaBase = formData.fecha || new Date().toISOString().split("T")[0];
      const fechaFormateada = `${fechaBase}T00:00:00`;
      
      // Preparar datos para enviar al servidor
      const facturaData: any = {
        idPedido: idPedidoParaFactura,
        fecha: fechaFormateada,
        nro: nroFactura,
        total: totalPedido,
      };
      
      // Validación final
      if (isNaN(facturaData.idPedido) || facturaData.idPedido <= 0) {
        throw new Error("El ID del pedido no es válido");
      }
      if (!facturaData.fecha || !facturaData.fecha.includes("T00:00:00")) {
        throw new Error("La fecha debe estar en formato YYYY-MM-DDT00:00:00");
      }
      
      // Imprimir payload en consola antes del POST
      console.log("========================================");
      console.log("📋 PAYLOAD FACTURA (antes de POST):");
      console.log(JSON.stringify(facturaData, null, 2));
      console.log("========================================");
      
      // Guardar directamente en el servidor
      await facturaService.addNewFactura(facturaData);
      
      Alert.alert("✅ Factura guardada", "La factura se guardó correctamente.");

      setModalVisible(false);
      resetForm();
      await loadData();
    } catch (e: any) {
      console.error("=== ERROR AL CREAR FACTURA ===");
      console.error("Error:", e);
      console.error("Mensaje:", e?.message);
      
      let errorMessage = e?.message || "No se pudo guardar la factura";
      if (errorMessage.toLowerCase().includes("interno") || errorMessage.toLowerCase().includes("internal")) {
        errorMessage = "Error interno del servidor. Verifica que:\n- El pedido existe\n- El pedido no tiene factura\n- Los datos son válidos\n\nError: " + errorMessage;
      }
      // Detectar error de ID nulo
      if (errorMessage.includes("The given id must not be null") || errorMessage.includes("id must not be null")) {
        errorMessage = "Se está enviando idPedido nulo. Verifica que el pedido tenga un ID válido.";
      }
      
      Alert.alert("Error al guardar factura", errorMessage);
    }
  };

  const handleDelete = (factura: FacturaWithDetails) => {
    const facturaId = factura.idFactura || factura.id;
    
    if (!facturaId) {
      Alert.alert("Error", "No se pudo identificar la factura a eliminar");
      return;
    }
    
    Alert.alert("Eliminar", "¿Estás seguro de eliminar esta factura?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await facturaService.deleteFactura(Number(facturaId));
            Alert.alert("Éxito", "Factura eliminada correctamente");
            await loadData();
          } catch (e: any) {
            console.error("Error eliminando factura:", e);
            const errorMsg = e?.message || "No se pudo eliminar la factura";
            Alert.alert("Error al eliminar", errorMsg);
            await loadData();
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setFormData({
      idPedido: "",
      fecha: new Date().toISOString().split("T")[0],
      nro: "",
    });
    setErrors({});
    setPedidoSeleccionadoNombre("");
    setEditingFactura(null);
  };

  const openNewModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const verDetalle = (factura: FacturaWithDetails) => {
    setSelectedFactura(factura);
    setDetailModalVisible(true);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Facturas</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
          <Text style={styles.addButtonText}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={facturas}
        keyExtractor={(item, index) => {
          return item.id ? String(item.id) : item.idFactura ? String(item.idFactura) : `factura-${index}`;
        }}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (
          <View style={styles.card}>
            <View style={styles.cardContent}>
              <Text style={styles.cardNumber}>#{index + 1}</Text>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle}>
                  {(() => {
                    if (item.nro && String(item.nro).trim() !== "") return `Nro: ${item.nro}`;
                    if (item.id) return `Nro: ${item.id}`;
                    return `Nro: ${index + 1}`;
                  })()}
                </Text>
                <Text style={styles.cardText}>Pedido: {item.idPedido}</Text>
                <Text style={styles.cardText}>Fecha: {item.fecha}</Text>
              </View>
            </View>
            <View style={styles.cardActions}>
              <TouchableOpacity
                style={styles.detailButton}
                onPress={() => verDetalle(item)}
              >
                <Text style={styles.detailButtonText}>Ver Detalle</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDelete(item)}
              >
                <Text style={styles.deleteButtonText}>Eliminar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No hay facturas registradas</Text>
            <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
              <Text style={styles.addButtonText}>Crear primera factura</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Modal de crear */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>Nueva Factura</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Pedido *</Text>
                <TouchableOpacity
                  style={[styles.input, { 
                    backgroundColor: pedidoSeleccionadoNombre ? "#E0F2FE" : "#FFF3CD", 
                    borderColor: pedidoSeleccionadoNombre ? Colors.primary : Colors.warning,
                    borderWidth: 2,
                    padding: 15,
                    minHeight: 50,
                    justifyContent: "center",
                  }]}
                  onPress={() => setShowPedidoModal(true)}
                >
                  <Text style={{
                    fontWeight: "600",
                    fontSize: 16,
                    color: pedidoSeleccionadoNombre ? Colors.primaryDark : "#856404",
                    textAlign: "center",
                  }}>
                    {pedidoSeleccionadoNombre 
                      ? `✓ ${pedidoSeleccionadoNombre}` 
                      : "⚠ Toca para seleccionar un pedido"}
                  </Text>
                </TouchableOpacity>
                {errors.idPedido && <Text style={styles.errorText}>{errors.idPedido}</Text>}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Fecha *</Text>
                <TextInput
                  style={[styles.input, errors.fecha && styles.inputError]}
                  value={formData.fecha}
                  editable={false}
                />
                {errors.fecha && <Text style={styles.errorText}>{errors.fecha}</Text>}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Nro Factura (opcional - se genera automáticamente si está vacío)</Text>
                <TextInput
                  style={[styles.input, errors.nro && styles.inputError]}
                  value={formData.nro}
                  onChangeText={(text) => {
                    setFormData({ ...formData, nro: text });
                    if (errors.nro) setErrors({ ...errors, nro: undefined });
                  }}
                  placeholder="Ej: FAC-000001 (se genera automáticamente si está vacío)"
                  placeholderTextColor="#999"
                  maxLength={20}
                />
                {errors.nro && <Text style={styles.errorText}>{errors.nro}</Text>}
                {!formData.nro && (
                  <Text style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 4 }}>
                    Se generará automáticamente: {generarSiguienteNro(facturas)}
                  </Text>
                )}
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    setModalVisible(false);
                    resetForm();
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                  <Text style={styles.saveButtonText}>Guardar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal para seleccionar pedido */}
      <Modal
        visible={showPedidoModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowPedidoModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: "70%" }]}>
            <Text style={styles.modalTitle}>Seleccionar Pedido</Text>
            <ScrollView>
              {pedidosSinFactura.length === 0 ? (
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ fontSize: 16, color: Colors.textSecondary, textAlign: "center" }}>
                    No hay pedidos disponibles sin factura
                  </Text>
                </View>
              ) : (
                pedidosSinFactura.map((p, idx) => {
                  const pedidoId = p.idPedido || p.id;
                  const pedidoIdString = pedidoId ? String(pedidoId) : "";
                  
                  // Obtener información del pedido
                  const clienteNombre = (p as any).clienteNombre || `Cliente ${p.idCliente || 'N/A'}`;
                  const fechaPedido = p.fecha || 'Sin fecha';
                  const totalPedido = (p as any).total || 0;
                  
                  const estaSeleccionado = formData.idPedido === pedidoIdString;
                  
                  return (
                    <TouchableOpacity
                      key={`pedido-${pedidoId || idx}-${idx}`}
                      style={[styles.input, { 
                        marginBottom: 10, 
                        padding: 15,
                        backgroundColor: estaSeleccionado ? "#E0F2FE" : Colors.backgroundLight,
                        borderWidth: estaSeleccionado ? 2 : 1,
                        borderColor: estaSeleccionado ? Colors.primary : Colors.border,
                      }]}
                      onPress={() => {
                        if (pedidoId) {
                          const pedidoIdFinal = String(pedidoId);
                          setFormData(prev => ({ ...prev, idPedido: pedidoIdFinal }));
                          setPedidoSeleccionadoNombre(`Pedido ${pedidoId} - ${clienteNombre} - BS. ${totalPedido.toFixed(2)}`);
                          setShowPedidoModal(false);
                          
                          if (errors.idPedido) {
                            setErrors(prev => ({ ...prev, idPedido: undefined }));
                          }
                        } else {
                          Alert.alert("Error", "Este pedido no tiene un ID válido. Por favor, selecciona otro pedido.");
                        }
                      }}
                    >
                      <Text style={{ 
                        fontSize: 16, 
                        fontWeight: estaSeleccionado ? "600" : "400",
                        color: estaSeleccionado ? Colors.primaryDark : Colors.textPrimary,
                      }}>
                        Pedido {pedidoId} - {clienteNombre}
                      </Text>
                      <Text style={{ 
                        fontSize: 14, 
                        color: Colors.textSecondary,
                        marginTop: 4,
                      }}>
                        Fecha: {fechaPedido} | Total: BS. {totalPedido.toFixed(2)}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            <TouchableOpacity
              style={[styles.cancelButton, { marginTop: 10 }]}
              onPress={() => setShowPedidoModal(false)}
            >
              <Text style={styles.cancelButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de detalle */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>Detalle de la Factura</Text>
              {selectedFactura && (
                <>
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Nro: </Text>
                    {selectedFactura.nro || `Factura ${selectedFactura.id}`}
                  </Text>
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Pedido: </Text>
                    {selectedFactura.idPedido}
                  </Text>
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Fecha: </Text>
                    {selectedFactura.fecha}
                  </Text>
                </>
              )}
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setDetailModalVisible(false)}
              >
                <Text style={styles.closeButtonText}>Cerrar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background, // Beige muy claro
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary, // Rosa pastel
    padding: 16,
    paddingTop: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.textPrimary, // Rosa oscuro
  },
  addButton: {
    backgroundColor: Colors.card, // Beige claro
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 14,
  },
  list: {
    padding: 16,
  },
  card: {
    backgroundColor: Colors.card, // Beige claro
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: Colors.cardShadow,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardContent: {
    flexDirection: "row",
    marginBottom: 12,
    alignItems: "center",
  },
  cardNumber: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.textSecondary, // Rosa medio
    marginRight: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary, // Rosa oscuro
    marginBottom: 4,
  },
  cardText: {
    fontSize: 14,
    color: Colors.textSecondary, // Rosa medio
    marginBottom: 4,
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
  },
  detailButton: {
    flex: 1,
    backgroundColor: Colors.primary, // Rosa pastel
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
  },
  detailButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 14,
  },
  deleteButton: {
    flex: 1,
    backgroundColor: "#FFE4E1", // Rosa pastel claro
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
  },
  deleteButtonText: {
    color: Colors.textSecondary, // Rosa medio
    fontWeight: "600",
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: Colors.textSecondary, // Rosa medio
    marginBottom: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(31, 41, 55, 0.5)", // Rosa oscuro con transparencia
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: Colors.card, // Beige claro
    borderRadius: 16,
    padding: 24,
    width: "90%",
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.textPrimary, // Rosa oscuro
    marginBottom: 24,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: Colors.textPrimary, // Rosa oscuro
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border, // Rosa pastel
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: Colors.textPrimary, // Rosa oscuro
    backgroundColor: Colors.backgroundLight,
  },
  inputError: {
    borderColor: Colors.error, // Rosa medio
  },
  errorText: {
    fontSize: 12,
    color: Colors.textSecondary, // Rosa medio
    marginTop: 4,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border, // Rosa pastel
    alignItems: "center",
    backgroundColor: Colors.backgroundLight,
  },
  cancelButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 16,
  },
  saveButton: {
    flex: 1,
    backgroundColor: Colors.primary, // Rosa pastel
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  saveButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 16,
  },
  detailText: {
    fontSize: 16,
    color: Colors.textPrimary, // Rosa oscuro
    marginBottom: 8,
  },
  detailLabel: {
    fontWeight: "700",
    color: Colors.textSecondary, // Rosa medio
  },
  closeButton: {
    backgroundColor: Colors.primary, // Rosa pastel
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 16,
  },
  closeButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 16,
  },
});


