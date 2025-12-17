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
import { productoService, Producto } from "../services/productoService";
import { Colors } from "../constants/colors";
import { useAuthStore } from "../store/authStore";

type Props = NativeStackScreenProps<MainStackParamList, "Productos">;

export function ProductosScreen({ navigation }: Props) {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProducto, setEditingProducto] = useState<Producto | null>(null);
  const [formData, setFormData] = useState({ nombre: "", precio: "" });
  const [errors, setErrors] = useState<{ nombre?: string; precio?: string }>({});

  useEffect(() => {
    loadProductos();
    const unsubscribe = navigation.addListener("focus", () => {
      loadProductos();
    });
    return unsubscribe;
  }, [navigation]);

  const loadProductos = async () => {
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

      const data = await productoService.listProductos();
      setProductos(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.error("[ProductosScreen] Error loading productos:", e);
      const errorMessage = e?.message || "No se pudieron cargar los productos";
      
      if (!errorMessage.includes("sesión") && !errorMessage.includes("permisos")) {
        Alert.alert("Error", errorMessage);
      }
      setProductos([]);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: { nombre?: string; precio?: string } = {};

    // Validación de nombre: min 2, max 100, letras/números/espacios, no solo números
    if (!formData.nombre.trim()) {
      newErrors.nombre = "El nombre es requerido";
    } else if (formData.nombre.trim().length < 2 || formData.nombre.trim().length > 100) {
      newErrors.nombre = "El nombre debe tener entre 2 y 100 caracteres";
    } else if (/^\d+$/.test(formData.nombre.trim())) {
      newErrors.nombre = "El nombre no puede ser solo números";
    } else if (!/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s]+$/.test(formData.nombre.trim())) {
      newErrors.nombre = "El nombre solo puede contener letras, números y espacios";
    } else {
      const productoId = editingProducto ? (editingProducto.idProd || editingProducto.id) : null;
      const exists = productos.some(
        (p) => {
          const pId = (p as any).idProd || p.id;
          return p.nombre.toLowerCase() === formData.nombre.trim().toLowerCase() && 
                 pId !== productoId;
        }
      );
      if (exists) {
        newErrors.nombre = "Ya existe un producto con este nombre";
      }
    }

    // Validación de precio: > 0, hasta 999999.99, 2 decimales
    const precioNum = parseFloat(formData.precio);
    if (!formData.precio.trim()) {
      newErrors.precio = "El precio es requerido";
    } else if (isNaN(precioNum) || precioNum <= 0 || precioNum > 999999.99) {
      newErrors.precio = "El precio debe estar entre 0.01 y 999999.99";
    } else {
      // Validar que tenga máximo 2 decimales
      const decimalParts = formData.precio.split(".");
      if (decimalParts.length > 1 && decimalParts[1].length > 2) {
        newErrors.precio = "El precio solo puede tener 2 decimales";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      const precioNum = parseFloat(formData.precio);
      if (editingProducto?.id) {
        await productoService.updateProducto(editingProducto.id, {
          nombre: formData.nombre.trim(),
          precio: precioNum,
        });
        Alert.alert("Éxito", "Producto actualizado correctamente");
      } else {
        await productoService.addNewProducto({
          nombre: formData.nombre.trim(),
          precio: precioNum,
        });
        Alert.alert("Éxito", "Producto creado correctamente");
      }
      setModalVisible(false);
      resetForm();
      loadProductos();
    } catch (e: any) {
      Alert.alert("Error", e?.message || "No se pudo guardar el producto");
    }
  };

  const handleEdit = (producto: Producto) => {
    setEditingProducto(producto);
    setFormData({ nombre: producto.nombre, precio: String(producto.precio) });
    setErrors({});
    setModalVisible(true);
  };

  const handleDelete = (id: number) => {
    Alert.alert("Eliminar", "¿Estás seguro de eliminar este producto?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await productoService.deleteProducto(id);
            Alert.alert("Éxito", "Producto eliminado correctamente");
            loadProductos();
          } catch (e: any) {
            Alert.alert("Error", e?.message || "No se pudo eliminar el producto");
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setFormData({ nombre: "", precio: "" });
    setEditingProducto(null);
    setErrors({});
  };

  const openNewModal = () => {
    resetForm();
    setModalVisible(true);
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
        <Text style={styles.headerTitle}>Productos</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
          <Text style={styles.addButtonText}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={productos}
        keyExtractor={(item, index) => item.id ? String(item.id) : `producto-${index}`}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (
          <View style={styles.card}>
            <View style={styles.cardContent}>
              <Text style={styles.cardNumber}>#{index + 1}</Text>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle}>{item.nombre}</Text>
                <Text style={styles.cardPrice}>BS. {item.precio.toFixed(2)}</Text>
              </View>
            </View>
            <View style={styles.cardActions}>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => handleEdit(item)}
              >
                <Text style={styles.editButtonText}>Editar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => item.id && handleDelete(item.id)}
              >
                <Text style={styles.deleteButtonText}>Eliminar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No hay productos registrados</Text>
            <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
              <Text style={styles.addButtonText}>Crear primer producto</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>
                {editingProducto ? "Editar Producto" : "Nuevo Producto"}
              </Text>

              <View style={styles.field}>
                <Text style={styles.label}>Nombre *</Text>
                <TextInput
                  style={[styles.input, errors.nombre && styles.inputError]}
                  value={formData.nombre}
                  onChangeText={(text) => {
                    setFormData({ ...formData, nombre: text });
                    if (errors.nombre) setErrors({ ...errors, nombre: undefined });
                  }}
                  placeholder="Ej: Monitor XL2546"
                  placeholderTextColor="#999"
                />
                {errors.nombre && <Text style={styles.errorText}>{errors.nombre}</Text>}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Precio (BS.) *</Text>
                <TextInput
                  style={[styles.input, errors.precio && styles.inputError]}
                  value={formData.precio}
                  onChangeText={(text) => {
                    setFormData({ ...formData, precio: text });
                    if (errors.precio) setErrors({ ...errors, precio: undefined });
                  }}
                  placeholder="Ej: 5200.00"
                  placeholderTextColor="#999"
                  keyboardType="decimal-pad"
                />
                {errors.precio && <Text style={styles.errorText}>{errors.precio}</Text>}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    padding: 16,
    paddingTop: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.textWhite,
  },
  addButton: {
    backgroundColor: Colors.backgroundLight,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: {
    color: Colors.primary,
    fontWeight: "600",
    fontSize: 14,
  },
  list: {
    padding: 16,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: Colors.cardShadow,
    shadowOpacity: 0.1,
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
    color: Colors.primary,
    marginRight: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  cardPrice: {
    fontSize: 16,
    color: Colors.textSecondary,
    fontWeight: "600",
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
  },
  editButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
  },
  editButtonText: {
    color: Colors.textWhite,
    fontWeight: "600",
    fontSize: 14,
  },
  deleteButton: {
    flex: 1,
    backgroundColor: Colors.error + "20",
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.error,
  },
  deleteButtonText: {
    color: Colors.error,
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
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(31, 41, 55, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 24,
    width: "90%",
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 24,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 12,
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
    borderColor: Colors.border,
    alignItems: "center",
    backgroundColor: Colors.backgroundLight,
  },
  cancelButtonText: {
    color: Colors.textPrimary,
    fontWeight: "600",
    fontSize: 16,
  },
  saveButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  saveButtonText: {
    color: Colors.textWhite,
    fontWeight: "600",
    fontSize: 16,
  },
});

