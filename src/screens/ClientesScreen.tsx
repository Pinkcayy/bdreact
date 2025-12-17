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
import { apiGet, apiDelete } from "../services/apiClient";
import { clienteService } from "../services/clienteService";
import { Colors } from "../constants/colors";
import { useAuthStore } from "../store/authStore";

type Cliente = {
  id?: number;
  nombre: string;
  email?: string;
};

type Props = NativeStackScreenProps<MainStackParamList, "Clientes">;

export function ClientesScreen({ navigation }: Props) {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
  const [formData, setFormData] = useState<Cliente>({
    nombre: "",
    email: "",
  });
  const [errors, setErrors] = useState<{ nombre?: string; email?: string }>({});

  useEffect(() => {
    loadClientes();
    const unsubscribe = navigation.addListener("focus", () => {
      loadClientes();
    });
    return unsubscribe;
  }, [navigation]);

  const loadClientes = async () => {
    try {
      setLoading(true);
      const token = useAuthStore.getState().token;
      
      // Verificar si hay token antes de hacer la petición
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

      const data = await clienteService.listClientes();
      setClientes(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.error("Error cargando clientes:", e);
      const errorMessage = e?.message || "No se pudieron cargar los clientes";
      
      // Si el error indica que necesita autenticación, no mostrar alerta adicional
      // porque el apiClient ya maneja el logout
      if (!errorMessage.includes("sesión") && !errorMessage.includes("permisos")) {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const newErrors: { nombre?: string; email?: string } = {};

    // Validación de nombre: min 2, max 100, letras/espacios con acentos
    if (!formData.nombre.trim()) {
      newErrors.nombre = "El nombre es requerido";
    } else if (formData.nombre.trim().length < 2 || formData.nombre.trim().length > 100) {
      newErrors.nombre = "El nombre debe tener entre 2 y 100 caracteres";
    } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(formData.nombre.trim())) {
      newErrors.nombre = "El nombre solo puede contener letras y espacios";
    }

    // Validación de email: gmail.com, parte local solo letras y números
    if (formData.email && formData.email.trim()) {
      if (!formData.email.includes("@gmail.com")) {
        newErrors.email = "El email debe ser de gmail.com";
      } else {
        const emailParts = formData.email.split("@");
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
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    try {
      if (editingCliente?.id) {
        await clienteService.updateCliente(editingCliente.id, formData);
        Alert.alert("Éxito", "Cliente actualizado correctamente");
      } else {
        await clienteService.addNewCliente(formData);
        Alert.alert("Éxito", "Cliente creado correctamente");
      }
      setModalVisible(false);
      resetForm();
      loadClientes();
    } catch (e: any) {
      Alert.alert("Error", e?.message || "No se pudo guardar el cliente");
    }
  };

  const handleEdit = (cliente: Cliente) => {
    setEditingCliente(cliente);
    setFormData(cliente);
    setModalVisible(true);
  };

  const handleDelete = (id: number) => {
    Alert.alert("Eliminar", "¿Estás segura de eliminar este cliente?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await clienteService.deleteCliente(id);
            Alert.alert("Éxito", "Cliente eliminado correctamente");
            loadClientes();
          } catch (e: any) {
            Alert.alert("Error", e?.message || "No se pudo eliminar el cliente");
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setFormData({
      nombre: "",
      email: "",
    });
    setErrors({});
    setEditingCliente(null);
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
        <Text style={styles.headerTitle}>Clientes</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
          <Text style={styles.addButtonText}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={clientes}
        keyExtractor={(item, index) => item.id ? String(item.id) : `cliente-${index}`}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardContent}>
              <Text style={styles.cardTitle}>{item.nombre}</Text>
              {item.email && <Text style={styles.cardText}>📧 {item.email}</Text>}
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
            <Text style={styles.emptyText}>No hay clientes registrados</Text>
            <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
              <Text style={styles.addButtonText}>Crear primer cliente</Text>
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
                {editingCliente ? "Editar Cliente" : "Nuevo Cliente"}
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
                  placeholder="Ej: Juan Pérez"
                  placeholderTextColor="#999"
                />
                {errors.nombre && <Text style={styles.errorText}>{errors.nombre}</Text>}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={[styles.input, errors.email && styles.inputError]}
                  value={formData.email}
                  onChangeText={(text) => {
                    setFormData({ ...formData, email: text });
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                  placeholder="Ej: juanperez123@gmail.com"
                  placeholderTextColor="#999"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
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
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  cardText: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 4,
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
    borderWidth: 2,
  },
  errorText: {
    color: Colors.error,
    fontSize: 12,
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

