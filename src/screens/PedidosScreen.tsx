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
import { Picker } from "@react-native-picker/picker";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { MainStackParamList } from "../navigation/AppNavigator";
import { pedidoService, Pedido, PedidoItem } from "../services/pedidoService";
import { clienteService, Cliente } from "../services/clienteService";
import { productoService, Producto } from "../services/productoService";
import { facturaService } from "../services/facturaService";
import { Colors } from "../constants/colors";
import { useAuthStore } from "../store/authStore";
import { API_BASE_URL } from "../config/api";

type Props = NativeStackScreenProps<MainStackParamList, "Pedidos">;

type PedidoWithDetails = Pedido & {
  clienteNombre?: string;
  total?: number;
};

type ProductoSeleccionado = {
  idProd: number;
  cantidad: number;
  producto?: Producto;
};

// Helper para obtener el ID del producto (compatibilidad con idProd e id)
const getProductoId = (p: Producto | any): number => {
  return Number((p as any).idProd) || Number(p.id) || 0;
};

export function PedidosScreen({ navigation }: Props) {
  const [pedidos, setPedidos] = useState<PedidoWithDetails[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [facturas, setFacturas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedPedido, setSelectedPedido] = useState<PedidoWithDetails | null>(null);
  const [formData, setFormData] = useState({
    idCliente: "",
    fecha: new Date().toISOString().split("T")[0],
    productosSeleccionados: [] as ProductoSeleccionado[],
  });
  const [errors, setErrors] = useState<{ idCliente?: string; fecha?: string; productos?: string }>({});
  const [clienteSeleccionadoNombre, setClienteSeleccionadoNombre] = useState<string>("");
  const [productosSeleccionadosNombres, setProductosSeleccionadosNombres] = useState<{[key: number]: string}>({});
  const [totalCalculado, setTotalCalculado] = useState(0);
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [showProductoModal, setShowProductoModal] = useState<number | null>(null);

  useEffect(() => {
    loadData();
    const unsubscribe = navigation.addListener("focus", () => {
      loadData();
    });
    return unsubscribe;
  }, [navigation]);

  // Calcular total cuando cambian los productos seleccionados
  useEffect(() => {
    let total = 0;
    formData.productosSeleccionados.forEach((p) => {
        // Buscar idProd en el objeto principal o en producto anidado
        let prodId = Number(p.idProd) || 0;
        if (prodId <= 0 && p.producto) {
          prodId = Number((p.producto as any).id) || Number((p.producto as any).idProd) || 0;
        }
        const cantidad = Number(p.cantidad || 0);
        
        if (prodId > 0 && cantidad > 0) {
          const producto = productos.find((prod) => getProductoId(prod) === prodId);
          if (producto && producto.precio) {
            total += (Number(producto.precio) || 0) * cantidad;
          }
        }
      });
      setTotalCalculado(total);
  }, [formData.productosSeleccionados, productos]);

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
      const [pedidosData, clientesData, productosData, facturasData] = await Promise.all([
        pedidoService.listPedidos(),
        clienteService.listClientes(),
        productoService.listProductos(),
        facturaService.listFacturas().catch(() => []), // Si falla, usar array vacío
      ]);

      const pedidosArray = Array.isArray(pedidosData) ? pedidosData : [];
      const clientesArray = Array.isArray(clientesData) ? clientesData : [];
      const productosArray = Array.isArray(productosData) ? productosData : [];
      const facturasArray = Array.isArray(facturasData) ? facturasData : [];

      // Normalizar clientes - usar idCliente de la API
      const clientesNormalizados = clientesArray.map((c: any) => {
        const clienteId = c.idCliente !== undefined ? c.idCliente : c.id;
        return {
          ...c,
          id: Number(clienteId) || clienteId,
          idCliente: Number(clienteId) || clienteId,
        };
      });
      // Normalizar productos - usar idProd de la API
      const productosNormalizados = productosArray.map((p: any) => {
        const prodId = p.idProd !== undefined ? p.idProd : p.id;
        return {
          ...p,
          id: Number(prodId) || prodId,
          idProd: Number(prodId) || prodId,
          precio: Number(p.precio) || 0,
        };
      });

      console.log("=== CLIENTES CARGADOS ===");
      console.log("Total clientes:", clientesNormalizados.length);
      console.log("Clientes (primeros 3):", clientesNormalizados.slice(0, 3).map(c => ({ 
        id: c.id, 
        idCliente: (c as any).idCliente,
        nombre: c.nombre 
      })));

      setClientes(clientesNormalizados);
      setProductos(productosNormalizados);
      setFacturas(facturasArray);

      // Procesar pedidos del servidor
      const pedidosWithDetails = pedidosArray.map((pedido: any) => {
        const clienteId = Number(pedido.idCliente);
        const cliente = clientesNormalizados.find((c) => Number(c.id) === clienteId);
        let total = pedido.total || 0;
        
        // Si no tiene total, calcularlo
        if (total === 0 && pedido.productos && Array.isArray(pedido.productos)) {
          pedido.productos.forEach((item: any) => {
            const prodId = Number(item.idProd);
            const cantidad = Number(item.cantidad || 0);
            const producto = productosNormalizados.find((p) => getProductoId(p) === prodId);
            if (producto && producto.precio) {
              total += Number(producto.precio) * cantidad;
            }
          });
        }
        
        // Formatear fecha si viene con timestamp completo
        let fechaFormateada = pedido.fecha;
        if (fechaFormateada && typeof fechaFormateada === 'string' && fechaFormateada.includes("T")) {
          fechaFormateada = fechaFormateada.split("T")[0];
        }
        
        return {
          ...pedido,
          fecha: fechaFormateada,
          clienteNombre: cliente?.nombre || pedido.nombreCliente || `Cliente ${clienteId}`,
          total,
        };
      });

      const todosLosPedidos = pedidosWithDetails;
      
      // Ordenar por fecha (más recientes primero)
      todosLosPedidos.sort((a: any, b: any) => {
        const fechaA = new Date(a.fecha).getTime();
        const fechaB = new Date(b.fecha).getTime();
        return fechaB - fechaA;
      });

      console.log("📦 Pedidos cargados:", todosLosPedidos.length);

      setPedidos(todosLosPedidos);
    } catch (e: any) {
      console.error("Error cargando pedidos:", e);
      const errorMessage = e?.message || "No se pudieron cargar los datos";
      
      if (!errorMessage.includes("sesión") && !errorMessage.includes("permisos")) {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: { idCliente?: string; fecha?: string; productos?: string } = {};

    // Validar cliente - verificar si hay nombre seleccionado aunque el ID no esté
    if (!formData.idCliente || formData.idCliente === "") {
      // Si hay nombre pero no ID, intentar encontrar el cliente
      if (clienteSeleccionadoNombre) {
        const clienteEncontrado = clientes.find(c => c.nombre === clienteSeleccionadoNombre);
        if (clienteEncontrado && (clienteEncontrado.id || clienteEncontrado.idCliente)) {
          // Actualizar el ID automáticamente
          const clienteId = clienteEncontrado.idCliente || clienteEncontrado.id;
          setFormData(prev => ({ ...prev, idCliente: String(clienteId) }));
        } else {
          newErrors.idCliente = "El cliente es requerido";
        }
      } else {
        newErrors.idCliente = "El cliente es requerido";
      }
    } else {
      // Verificar que el ID sea válido
      const clienteIdNum = Number(formData.idCliente) || 0;
      if (clienteIdNum <= 0 || isNaN(clienteIdNum) || String(formData.idCliente).startsWith("temp-")) {
        // Si el ID no es válido pero hay nombre, intentar encontrar el cliente
        if (clienteSeleccionadoNombre) {
          const clienteEncontrado = clientes.find(c => c.nombre === clienteSeleccionadoNombre);
          if (clienteEncontrado && (clienteEncontrado.id || clienteEncontrado.idCliente)) {
            // Actualizar el ID automáticamente
            const clienteId = clienteEncontrado.idCliente || clienteEncontrado.id;
            setFormData(prev => ({ ...prev, idCliente: String(clienteId) }));
          } else {
            newErrors.idCliente = "El cliente seleccionado no es válido";
          }
        } else {
          newErrors.idCliente = "El cliente es requerido";
        }
      }
    }

    const hoy = new Date().toISOString().split("T")[0];
    if (!formData.fecha) {
      newErrors.fecha = "La fecha es requerida";
    } else if (formData.fecha !== hoy) {
      newErrors.fecha = "La fecha debe ser el día de hoy";
    }

    if (formData.productosSeleccionados.length === 0) {
      newErrors.productos = "Debe agregar al menos un producto";
    } else {
      // Validar cada producto individualmente
      const productosInvalidos = formData.productosSeleccionados.filter((p) => {
        let prodId = Number(p.idProd) || 0;
        if (prodId <= 0 && p.producto) {
          prodId = Number((p.producto as any).id) || Number((p.producto as any).idProd) || 0;
        }
        const idProdValido = prodId > 0;
        const cantidadValida = p.cantidad && Number(p.cantidad) >= 1 && Number(p.cantidad) <= 9999;
        return !idProdValido || !cantidadValida;
      });
      
      if (productosInvalidos.length > 0) {
        const sinProducto = productosInvalidos.some((p) => {
          let prodId = Number(p.idProd) || 0;
          if (prodId <= 0 && p.producto) {
            prodId = Number((p.producto as any).id) || Number((p.producto as any).idProd) || 0;
          }
          return prodId <= 0;
        });
        const sinCantidad = productosInvalidos.some((p) => !p.cantidad || Number(p.cantidad) < 1 || Number(p.cantidad) > 9999);
        if (sinProducto && sinCantidad) {
          newErrors.productos = "Debe seleccionar un producto y una cantidad válida (1-9999) para todos los items";
        } else if (sinProducto) {
          newErrors.productos = "Debe seleccionar un producto para todos los items";
        } else {
          newErrors.productos = "Todos los productos deben tener una cantidad válida (1-9999)";
        }
      }

      // Validar que no haya productos duplicados
      const idsProductos = formData.productosSeleccionados.map((p) => {
        let prodId = Number(p.idProd) || 0;
        if (prodId <= 0 && p.producto) {
          prodId = Number((p.producto as any).id) || Number((p.producto as any).idProd) || 0;
        }
        return prodId;
      }).filter(id => id > 0);
      
      const idsUnicos = new Set(idsProductos);
      if (idsProductos.length !== idsUnicos.size) {
        newErrors.productos = "No se permiten productos duplicados. Cada producto solo puede aparecer una vez.";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    // Validar antes de enviar
    console.log("=== INTENTANDO GUARDAR PEDIDO ===");
    console.log("formData.idCliente (original):", formData.idCliente);
    console.log("clienteSeleccionadoNombre:", clienteSeleccionadoNombre);
    console.log("Total clientes cargados:", clientes.length);
    console.log("Clientes disponibles:", clientes.map(c => ({ 
      id: c.id, 
      idCliente: (c as any).idCliente,
      nombre: c.nombre 
    })));
    
    // Si no hay clientes cargados, recargar
    if (clientes.length === 0) {
      console.log("⚠️ No hay clientes cargados, recargando...");
      await loadData();
    }
    
    // Buscar el cliente de múltiples formas
    let clienteEncontrado = null;
    let clienteId = 0;
    
    // 1. Intentar buscar por ID guardado (comparación flexible)
    if (formData.idCliente && formData.idCliente !== "" && !String(formData.idCliente).startsWith("temp-")) {
      // Buscar por ID exacto (string)
      clienteEncontrado = clientes.find(c => {
        if (c.id === undefined || c.id === null) return false;
        return String(c.id) === String(formData.idCliente);
      });
      
      // Si no se encontró, buscar por ID numérico
      if (!clienteEncontrado) {
        const idBuscado = Number(formData.idCliente) || 0;
        if (idBuscado > 0) {
          clienteEncontrado = clientes.find(c => Number(c.id) === idBuscado);
        }
      }
      
      if (clienteEncontrado) {
        console.log("✅ Cliente encontrado por ID:", clienteEncontrado);
      }
    }
    
    // 2. Si no se encontró, buscar por nombre (comparación flexible)
    if (!clienteEncontrado && clienteSeleccionadoNombre) {
      clienteEncontrado = clientes.find(c => {
        const nombreCliente = (c.nombre || "").trim().toLowerCase();
        const nombreBuscado = clienteSeleccionadoNombre.trim().toLowerCase();
        return nombreCliente === nombreBuscado;
      });
      
      if (clienteEncontrado) {
        console.log("✅ Cliente encontrado por nombre:", clienteEncontrado);
      }
    }
    
    // 3. Si se encontró el cliente, extraer su ID
    if (clienteEncontrado && clienteEncontrado.id !== undefined && clienteEncontrado.id !== null) {
      // Intentar convertir el ID a número
      clienteId = Number(clienteEncontrado.id) || 0;
      if (clienteId === 0) {
        clienteId = parseInt(String(clienteEncontrado.id), 10) || 0;
      }
      
      if (clienteId > 0) {
        console.log("✅ ID del cliente encontrado:", clienteId);
        // Actualizar formData con el ID correcto
        setFormData(prev => ({ ...prev, idCliente: String(clienteId) }));
      } else {
        console.error("❌ El cliente encontrado no tiene ID válido:", clienteEncontrado);
        Alert.alert("Error", `El cliente "${clienteSeleccionadoNombre || 'seleccionado'}" no tiene un ID válido.`);
        setErrors({ ...errors, idCliente: "El cliente no tiene un ID válido" });
        return;
      }
    } else {
      console.error("❌ No se pudo encontrar el cliente");
      console.error("ID buscado:", formData.idCliente);
      console.error("Nombre buscado:", clienteSeleccionadoNombre);
      console.error("Clientes disponibles:", clientes);
      Alert.alert("Error", `No se pudo encontrar el cliente. Por favor, selecciona el cliente nuevamente.`);
      setErrors({ ...errors, idCliente: "El cliente no se encontró" });
      return;
    }
    
    // Validación final
    if (clienteId <= 0 || isNaN(clienteId)) {
      console.error("❌ ID del cliente final no es válido:", clienteId);
      Alert.alert("Error", "El ID del cliente no es válido");
      setErrors({ ...errors, idCliente: "El cliente es requerido" });
      return;
    }
    
    console.log("✅ Cliente validado correctamente - ID:", clienteId);

    // Filtrar solo productos válidos (con idProd > 0 y cantidad >= 1)
    // Si idProd es 0 pero producto.idProd existe, usar ese
    const pedidoItems: PedidoItem[] = formData.productosSeleccionados
      .filter((p) => {
        // Intentar obtener idProd del objeto principal o del objeto producto anidado
        let prodId = Number(p.idProd) || 0;
        if (prodId <= 0 && p.producto && (p.producto as any).idProd) {
          prodId = Number((p.producto as any).idProd) || 0;
        }
        if (prodId <= 0 && p.producto && (p.producto as any).id) {
          prodId = Number((p.producto as any).id) || 0;
        }
        const cantidad = Number(p.cantidad || 0);
        console.log(`Producto filtrado: idProd=${prodId}, cantidad=${cantidad}, válido=${prodId > 0 && cantidad >= 1}`);
        return prodId > 0 && cantidad >= 1;
      })
      .map((p) => {
        // Obtener idProd del objeto principal o del objeto producto anidado
        let prodId = Number(p.idProd) || 0;
        if (prodId <= 0 && p.producto && (p.producto as any).idProd) {
          prodId = Number((p.producto as any).idProd) || 0;
        }
        if (prodId <= 0 && p.producto && (p.producto as any).id) {
          prodId = Number((p.producto as any).id) || 0;
        }
        return {
          idProd: prodId,
          cantidad: Number(p.cantidad || 1),
        };
      });

    console.log("pedidoItems después de filtrar:", pedidoItems);

    if (pedidoItems.length === 0) {
      console.error("❌ No hay productos válidos");
      console.error("formData.productosSeleccionados:", JSON.stringify(formData.productosSeleccionados, null, 2));
      console.error("productosSeleccionadosNombres:", productosSeleccionadosNombres);
      
      // Mostrar información útil al usuario
      const productosSinSeleccionar = formData.productosSeleccionados.filter(p => !p.idProd || Number(p.idProd) <= 0);
      Alert.alert(
        "Error", 
        `Debe agregar al menos un producto válido.\n\nProductos agregados: ${formData.productosSeleccionados.length}\nProductos sin seleccionar: ${productosSinSeleccionar.length}\n\nAsegúrate de:\n1. Agregar un producto (+ Agregar)\n2. Tocar el campo y seleccionar un producto del modal\n3. Verificar que el producto aparezca en azul`
      );
      setErrors({ ...errors, productos: "Debe agregar al menos un producto válido" });
      return;
    }

    // Validar que todos los productos tengan idProd válido
    const productosInvalidos = pedidoItems.filter((p) => !p.idProd || p.idProd <= 0);
    if (productosInvalidos.length > 0) {
      Alert.alert("Error", "Todos los productos deben estar seleccionados correctamente");
      setErrors({ ...errors, productos: "Debe seleccionar un producto para todos los items" });
      return;
    }

    try {
      // Formatear fecha como YYYY-MM-DDT00:00:00 (formato requerido por la API)
      const fechaBase = formData.fecha || new Date().toISOString().split("T")[0];
      const fechaFormateada = `${fechaBase}T00:00:00`;
      
      // Preparar datos para enviar al servidor - formato exacto requerido
      const pedidoDataLimpio = {
        idCliente: Number(clienteId),
        fecha: fechaFormateada,
        productos: pedidoItems.map(item => ({
          idProd: Number(item.idProd),
          cantidad: Number(item.cantidad),
        })),
      };
      
      // Validación final
      if (isNaN(pedidoDataLimpio.idCliente) || pedidoDataLimpio.idCliente <= 0) {
        throw new Error("El ID del cliente no es válido");
      }
      if (!pedidoDataLimpio.fecha || !pedidoDataLimpio.fecha.includes("T00:00:00")) {
        throw new Error("La fecha debe estar en formato YYYY-MM-DDT00:00:00");
      }
      if (!Array.isArray(pedidoDataLimpio.productos) || pedidoDataLimpio.productos.length === 0) {
        throw new Error("Debe haber al menos un producto");
      }
      
      // Validar cada producto
      for (let i = 0; i < pedidoDataLimpio.productos.length; i++) {
        const p = pedidoDataLimpio.productos[i];
        if (isNaN(p.idProd) || p.idProd <= 0) {
          throw new Error(`Producto ${i + 1}: ID inválido`);
        }
        if (isNaN(p.cantidad) || p.cantidad <= 0 || p.cantidad > 9999) {
          throw new Error(`Producto ${i + 1}: Cantidad inválida (debe ser entre 1 y 9999)`);
        }
      }

      // Imprimir payload en consola antes del POST
      console.log("========================================");
      console.log("📋 PAYLOAD PEDIDO (antes de POST):");
      console.log(JSON.stringify(pedidoDataLimpio, null, 2));
      console.log("========================================");

      // Guardar directamente en el servidor
      const response = await pedidoService.addNewPedido(pedidoDataLimpio);
      
      Alert.alert("✅ Pedido guardado", "El pedido se guardó correctamente.");

      setModalVisible(false);
      resetForm();
      await loadData();
    } catch (e: any) {
      console.error("=== ERROR COMPLETO ===");
      console.error("Error:", e);
      console.error("Mensaje:", e?.message);
      
      let errorMessage = "No se pudo guardar el pedido";
      if (e?.message) {
        errorMessage = e.message;
        // Si es error interno del servidor, mostrar mensaje más específico
        if (errorMessage.toLowerCase().includes("interno") || errorMessage.toLowerCase().includes("internal")) {
          errorMessage = "Error interno del servidor. Verifica que:\n- El cliente existe\n- Los productos existen\n- Los datos son válidos\n\nError: " + errorMessage;
        }
        // Detectar error de ID nulo
        if (errorMessage.includes("The given id must not be null") || errorMessage.includes("id must not be null")) {
          errorMessage = "Se está enviando idProd o idCliente nulo. Verifica que todos los productos y el cliente tengan IDs válidos.";
        }
      }
      
      Alert.alert("Error al guardar pedido", errorMessage);
    }
  };

  const handleDelete = (pedido: PedidoWithDetails) => {
    const pedidoId = pedido.idPedido || pedido.id;
    
    if (!pedidoId) {
      Alert.alert("Error", "No se pudo identificar el pedido a eliminar");
      return;
    }
    
    Alert.alert("Eliminar pedido", `¿Estás seguro de eliminar este pedido?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await pedidoService.deletePedido(Number(pedidoId));
            Alert.alert("✅ Éxito", "Pedido eliminado correctamente.");
            await loadData();
          } catch (e: any) {
            console.error("Error eliminando pedido:", e);
            const errorMsg = e?.message || "No se pudo eliminar el pedido";
            Alert.alert("❌ Error al eliminar", errorMsg);
            await loadData();
          }
        },
      },
    ]);
  };

  const handleGenerarFactura = async (pedido: PedidoWithDetails) => {
    const pedidoId = pedido.idPedido || pedido.id;
    
    if (!pedidoId) {
      Alert.alert("Error", "El pedido no tiene un ID válido");
      return;
    }

    const tieneFactura = facturas.some((f) => f.idPedido === pedidoId);
    if (tieneFactura) {
      return Alert.alert("Error", "Este pedido ya tiene una factura asociada");
    }

    try {
      const hoy = new Date().toISOString().split("T")[0];
      const pedidoIdNum = Number(pedidoId);
      
      if (isNaN(pedidoIdNum) || pedidoIdNum <= 0) {
        Alert.alert("Error", "El ID del pedido no es válido");
        return;
      }
      
      const facturaData = {
        idPedido: pedidoIdNum,
        fecha: String(hoy),
      };
      
      console.log("=== GENERANDO FACTURA ===");
      console.log(JSON.stringify(facturaData, null, 2));
      
      await facturaService.addNewFactura(facturaData);
      Alert.alert("Éxito", "Factura generada correctamente");
      loadData();
    } catch (e: any) {
      console.error("Error generando factura:", e?.message || e);
      let errorMessage = e?.message || "No se pudo generar la factura";
      if (errorMessage.toLowerCase().includes("interno") || errorMessage.toLowerCase().includes("internal")) {
        errorMessage = "Error interno del servidor. Verifica que el pedido existe y no tiene factura.\n\nError: " + errorMessage;
      }
      Alert.alert("Error al generar factura", errorMessage);
    }
  };

  const addProducto = () => {
    setFormData(prev => ({
      ...prev,
      productosSeleccionados: [...prev.productosSeleccionados, { idProd: 0, cantidad: 1, producto: undefined }],
    }));
  };

  const removeProducto = (index: number) => {
    const nuevos = formData.productosSeleccionados.filter((_, i) => i !== index);
    setFormData({ ...formData, productosSeleccionados: nuevos });
  };

  const updateProducto = (index: number, field: "idProd" | "cantidad", value: any) => {
    const numValue = field === "cantidad" ? Math.max(1, Number(value) || 1) : Number(value);
    
    console.log(`=== ACTUALIZANDO PRODUCTO ${index} ===`);
    console.log("Campo:", field);
    console.log("Valor recibido:", value);
    console.log("Valor numérico:", numValue);
    
    // Si es idProd, actualizar el nombre ANTES de actualizar formData
    if (field === "idProd" && numValue > 0) {
      const producto = productos.find((p) => getProductoId(p) === numValue);
      if (producto) {
        const nombreProducto = `${producto.nombre} - BS. ${(Number(producto.precio) || 0).toFixed(2)}`;
        // ACTUALIZAR EL NOMBRE PRIMERO
        setProductosSeleccionadosNombres(prev => {
          const nuevosNombres = { ...prev };
          nuevosNombres[index] = nombreProducto;
          console.log("✅ Actualizando nombre producto:", index, nombreProducto);
          return nuevosNombres;
        });
      }
    } else if (field === "idProd" && numValue === 0) {
      // Limpiar el nombre si se deselecciona
      setProductosSeleccionadosNombres(prev => {
        const nuevosNombres = { ...prev };
        delete nuevosNombres[index];
        return nuevosNombres;
      });
    }
    
    setFormData(prev => {
      const nuevos = [...prev.productosSeleccionados];
      
      // Asegurar que el índice existe
      if (!nuevos[index]) {
        nuevos[index] = { idProd: 0, cantidad: 1, producto: undefined };
      }
      
      // Crear un nuevo objeto para forzar la actualización
      let productoActualizado: any;
      
      if (field === "idProd") {
        // Cuando se actualiza idProd, crear un objeto completamente nuevo
        productoActualizado = {
          idProd: numValue,
          cantidad: nuevos[index]?.cantidad || 1,
          producto: numValue > 0 ? productos.find((p) => getProductoId(p) === numValue) : undefined,
        };
        console.log("✅ ACTUALIZANDO idProd:", numValue);
        console.log("✅ Producto encontrado:", productoActualizado.producto);
      } else {
        // Cuando se actualiza cantidad, mantener el idProd
        productoActualizado = {
          ...nuevos[index],
          [field]: numValue,
        };
      }
      
      console.log("Producto actualizado completo:", productoActualizado);
      
      nuevos[index] = productoActualizado;
      console.log("✅ Producto guardado en array en índice", index, ":", nuevos[index]);
      const nuevoFormData = { ...prev, productosSeleccionados: nuevos };
      
      console.log("Nuevo formData.productosSeleccionados:", nuevoFormData.productosSeleccionados);
      
      // RECALCULAR EL TOTAL INMEDIATAMENTE
      let nuevoTotal = 0;
      nuevoFormData.productosSeleccionados.forEach((prod) => {
        // Buscar idProd en el objeto principal o en producto anidado
        let prodId = Number(prod.idProd) || 0;
        if (prodId <= 0 && prod.producto) {
          prodId = Number((prod.producto as any).id) || Number((prod.producto as any).idProd) || 0;
        }
        const cantidad = Number(prod.cantidad) || 0;
        const producto = productos.find((p) => {
          const pId = Number((p as any).idProd) || Number(p.id) || 0;
          return pId === prodId && prodId > 0;
        });
        if (producto && producto.precio) {
          nuevoTotal += (Number(producto.precio) || 0) * cantidad;
        }
      });
      setTotalCalculado(nuevoTotal);
      
      return nuevoFormData;
    });
    
    // Limpiar error de productos si se corrige
    if (errors.productos) {
      setErrors(prev => ({ ...prev, productos: undefined }));
    }
  };


  const resetForm = () => {
    setFormData({
      idCliente: "",
      fecha: new Date().toISOString().split("T")[0],
      productosSeleccionados: [],
    });
    setErrors({});
    setTotalCalculado(0);
    setClienteSeleccionadoNombre("");
    setProductosSeleccionadosNombres({});
  };

  const openNewModal = () => {
    resetForm();
    setModalVisible(true);
    // Forzar actualización del estado
    setFormData({
      idCliente: "",
      fecha: new Date().toISOString().split("T")[0],
      productosSeleccionados: [],
    });
  };

  const verDetalle = (pedido: PedidoWithDetails) => {
    setSelectedPedido(pedido);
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
        <Text style={styles.headerTitle}>Pedidos</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
          <Text style={styles.addButtonText}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={pedidos}
        keyExtractor={(item, index) => {
          return item.id ? String(item.id) : item.idPedido ? String(item.idPedido) : `pedido-${index}`;
        }}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => {
          const pedidoId = item.idPedido || item.id;
          const tieneFactura = facturas.some((f) => f.idPedido === pedidoId);
          return (
            <View style={styles.card}>
              <View style={styles.cardContent}>
                <Text style={styles.cardNumber}>#{index + 1}</Text>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{item.clienteNombre || `Cliente ${item.idCliente}`}</Text>
                  <Text style={styles.cardText}>Fecha: {item.fecha}</Text>
                  <Text style={styles.cardPrice}>Total: BS. {item.total?.toFixed(2) || "0.00"}</Text>
                </View>
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.detailButton}
                  onPress={() => verDetalle(item)}
                >
                  <Text style={styles.detailButtonText}>Ver Detalle</Text>
                </TouchableOpacity>
                {!tieneFactura && (
                  <TouchableOpacity
                    style={styles.facturaButton}
                    onPress={() => handleGenerarFactura(item)}
                  >
                    <Text style={styles.facturaButtonText}>Generar Factura</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDelete(item)}
                >
                  <Text style={styles.deleteButtonText}>Eliminar</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No hay pedidos registrados</Text>
            <TouchableOpacity style={styles.addButton} onPress={openNewModal}>
              <Text style={styles.addButtonText}>Crear primer pedido</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Modal de crear/editar */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>Nuevo Pedido</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Cliente *</Text>
                <TouchableOpacity
                  style={[styles.input, { 
                    backgroundColor: clienteSeleccionadoNombre ? "#E0F2FE" : "#FFF3CD", 
                    borderColor: clienteSeleccionadoNombre ? Colors.primary : Colors.warning,
                    borderWidth: 2,
                    padding: 15,
                    minHeight: 50,
                    justifyContent: "center",
                  }]}
                  onPress={() => setShowClienteModal(true)}
                >
                  <Text style={{
                    fontWeight: "600",
                    fontSize: 16,
                    color: clienteSeleccionadoNombre ? Colors.primaryDark : "#856404",
                    textAlign: "center",
                  }}>
                    {clienteSeleccionadoNombre 
                      ? `✓ Cliente: ${clienteSeleccionadoNombre}` 
                      : "⚠ Toca para seleccionar un cliente"}
                  </Text>
                </TouchableOpacity>
                
                {errors.idCliente && <Text style={styles.errorText}>{errors.idCliente}</Text>}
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
                <View style={styles.productosHeader}>
                  <Text style={styles.label}>Productos *</Text>
                  <TouchableOpacity style={styles.addProductoButton} onPress={addProducto}>
                    <Text style={styles.addProductoButtonText}>+ Agregar</Text>
                  </TouchableOpacity>
                </View>
                {formData.productosSeleccionados.map((prod, index) => {
                  // Buscar idProd en el objeto principal o en producto anidado
                  let prodIdNum = Number(prod.idProd) || 0;
                  if (prodIdNum <= 0 && prod.producto) {
                    prodIdNum = Number((prod.producto as any).id) || Number((prod.producto as any).idProd) || 0;
                  }
                  
                  const productoSeleccionado = productos.find((p) => {
                    const pId = getProductoId(p);
                    return pId === prodIdNum && pId > 0;
                  });
                  
                  const cantidad = Number(prod.cantidad) || 1;
                  const subtotal = productoSeleccionado && cantidad 
                    ? (Number(productoSeleccionado.precio) || 0) * cantidad 
                    : 0;
                  
                  return (
                    <View key={`prod-form-${index}-${prod.idProd || 0}`} style={styles.productoRow}>
                      <TouchableOpacity
                        style={[styles.cantidadInput, {
                          flex: 1,
                          marginRight: 8,
                          backgroundColor: productosSeleccionadosNombres[index] ? "#E0F2FE" : Colors.backgroundLight,
                          borderColor: productosSeleccionadosNombres[index] ? Colors.primary : Colors.border,
                          borderWidth: productosSeleccionadosNombres[index] ? 2 : 1,
                          padding: 12,
                          minHeight: 40,
                          justifyContent: "center",
                        }]}
                        onPress={() => setShowProductoModal(index)}
                      >
                        <Text style={{
                          color: productosSeleccionadosNombres[index] ? Colors.primaryDark : Colors.textPrimary,
                          fontWeight: productosSeleccionadosNombres[index] ? "600" : "400",
                          fontSize: 14,
                        }}>
                          {productosSeleccionadosNombres[index] 
                            ? `${productosSeleccionadosNombres[index]} - Subtotal: BS. ${subtotal.toFixed(2)}`
                            : "⚠ Toca para seleccionar producto"}
                        </Text>
                      </TouchableOpacity>
                      
                      <TextInput
                        style={styles.cantidadInput}
                        value={String(cantidad)}
                        onChangeText={(text) => {
                          const numValue = Math.max(1, parseInt(text) || 1);
                          updateProducto(index, "cantidad", numValue);
                        }}
                        keyboardType="numeric"
                        placeholder="Ej: 1"
                        placeholderTextColor="#999"
                      />
                      <TouchableOpacity
                        style={styles.removeButton}
                        onPress={() => removeProducto(index)}
                      >
                        <Text style={styles.removeButtonText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
                {errors.productos && <Text style={styles.errorText}>{errors.productos}</Text>}
                <Text style={styles.totalText}>Total: BS. {totalCalculado.toFixed(2)}</Text>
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
              <Text style={styles.modalTitle}>Detalle del Pedido</Text>
              {selectedPedido && (
                <>
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Cliente: </Text>
                    {selectedPedido.clienteNombre || `Cliente ${selectedPedido.idCliente}`}
                  </Text>
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Fecha: </Text>
                    {selectedPedido.fecha}
                  </Text>
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Total: </Text>
                    BS. {selectedPedido.total?.toFixed(2) || "0.00"}
                  </Text>
                  {selectedPedido.productos && selectedPedido.productos.length > 0 && (
                    <View style={styles.productosList}>
                      <Text style={styles.detailLabel}>Productos:</Text>
                      {selectedPedido.productos.map((item, idx) => {
                        const producto = productos.find((p) => getProductoId(p) === item.idProd);
                        return (
                          <Text key={`pedido-item-${selectedPedido.id || 'unknown'}-${idx}-${item.idProd || 'prod'}`} style={styles.detailText}>
                            • {producto?.nombre || `Producto ${item.idProd}`} - Cantidad: {item.cantidad}
                          </Text>
                        );
                      })}
                    </View>
                  )}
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

      {/* Modal para seleccionar cliente */}
      <Modal
        visible={showClienteModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowClienteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: "70%" }]}>
            <Text style={styles.modalTitle}>Seleccionar Cliente</Text>
            <ScrollView>
              <TouchableOpacity
                key="ninguno-cliente"
                style={[styles.input, { marginBottom: 10, padding: 15 }]}
                onPress={() => {
                  setFormData(prev => ({ ...prev, idCliente: "" }));
                  setClienteSeleccionadoNombre("");
                  setShowClienteModal(false);
                }}
              >
                <Text style={{ fontSize: 16, color: Colors.textPrimary }}>Ninguno</Text>
              </TouchableOpacity>
              {clientes.map((c, idx) => {
                // Usar el ID tal como viene - puede ser string, número, etc.
                // Convertir a string para comparación consistente
                const idCliente = c.id !== undefined && c.id !== null ? String(c.id) : "";
                
                return (
                  <TouchableOpacity
                    key={`cliente-${c.id || idx}-${idx}`}
                    style={[styles.input, { 
                      marginBottom: 10, 
                      padding: 15,
                      backgroundColor: formData.idCliente === idCliente ? "#E0F2FE" : Colors.backgroundLight,
                    }]}
                    onPress={() => {
                      // PERMITIR seleccionar cualquier cliente - guardar el ID tal como viene
                      // Asegurar que siempre guardemos el ID como string
                      const clienteIdFinal = idCliente || (c.id !== undefined && c.id !== null ? String(c.id) : "");
                      
                      console.log("=== SELECCIONANDO CLIENTE ===");
                      console.log("Cliente objeto completo:", c);
                      console.log("Cliente ID (original):", c.id);
                      console.log("Cliente ID (tipo):", typeof c.id);
                      console.log("Cliente ID (string final):", clienteIdFinal);
                      console.log("Cliente nombre:", c.nombre);
                      
                      // Actualizar el estado
                      setFormData(prev => {
                        const nuevo = { ...prev, idCliente: clienteIdFinal };
                        console.log("✅ Estado actualizado - formData.idCliente:", nuevo.idCliente);
                        return nuevo;
                      });
                      
                      // Guardar el nombre del cliente
                      const nombreCliente = c.nombre || `Cliente ${c.id || idx}`;
                      setClienteSeleccionadoNombre(nombreCliente);
                      
                      // Cerrar el modal
                      setShowClienteModal(false);
                      
                      // Mostrar confirmación
                      Alert.alert("✅ Cliente seleccionado", `Cliente: ${nombreCliente}`);
                    }}
                  >
                    <Text style={{ 
                      fontSize: 16, 
                      fontWeight: formData.idCliente === idCliente ? "600" : "400",
                      color: formData.idCliente === idCliente ? Colors.primaryDark : Colors.textPrimary,
                    }}>
                      {c.nombre || `Cliente ${c.id || idx}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.saveButton, { marginTop: 10 }]}
              onPress={() => setShowClienteModal(false)}
            >
              <Text style={styles.saveButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal para seleccionar producto */}
      <Modal
        visible={showProductoModal !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowProductoModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: "70%" }]}>
            <Text style={styles.modalTitle}>Seleccionar Producto</Text>
            <ScrollView>
              <TouchableOpacity
                key="ninguno-producto"
                style={[styles.input, { marginBottom: 10, padding: 15 }]}
                onPress={() => {
                  if (showProductoModal !== null) {
                    updateProducto(showProductoModal, "idProd", 0);
                    setShowProductoModal(null);
                  }
                }}
              >
                <Text style={{ fontSize: 16, color: Colors.textPrimary }}>Ninguno</Text>
              </TouchableOpacity>
              {productos
                .filter((p) => {
                  const pId = getProductoId(p);
                  const yaSeleccionado = formData.productosSeleccionados.some((sel, i) => {
                    const selId = Number(sel.idProd) || 0;
                    return i !== showProductoModal && selId === pId && selId > 0;
                  });
                  return !yaSeleccionado;
                })
                .map((p, prodIdx) => {
                  const prodId = getProductoId(p);
                  const prodIndex = showProductoModal;
                  const estaSeleccionado = prodIndex !== null && 
                    Number(formData.productosSeleccionados[prodIndex]?.idProd) === prodId;
                  
                  // Usar key único con índice para evitar duplicados
                  const productKey = p.id ? `producto-${p.id}-${prodIdx}` : `producto-temp-${prodIdx}`;
                  
                  return (
                    <TouchableOpacity
                      key={productKey}
                      style={[styles.input, { 
                        marginBottom: 10, 
                        padding: 15,
                        backgroundColor: estaSeleccionado ? "#E0F2FE" : Colors.backgroundLight,
                      }]}
                      onPress={() => {
                        if (showProductoModal !== null) {
                          const index = showProductoModal;
                          console.log("=== SELECCIONANDO PRODUCTO DESDE MODAL ===");
                          console.log("Index:", index);
                          console.log("Producto ID:", prodId);
                          console.log("Producto:", p);
                          
                          // ACTUALIZAR EL ESTADO DIRECTAMENTE
                          // Asegurar que prodId sea un número válido
                          const prodIdFinal = getProductoId(p);
                          
                          setFormData(prev => {
                            const nuevos = [...prev.productosSeleccionados];
                            if (!nuevos[index]) {
                              nuevos[index] = { idProd: 0, cantidad: 1, producto: undefined };
                            }
                            
                            // ACTUALIZAR EL PRODUCTO - Asegurar que idProd se guarde correctamente
                            nuevos[index] = {
                              idProd: prodIdFinal, // FORZAR que idProd sea el valor correcto
                              cantidad: nuevos[index]?.cantidad || 1,
                              producto: p,
                            };
                            
                            console.log("✅ Producto actualizado en formData:", {
                              idProd: nuevos[index].idProd,
                              cantidad: nuevos[index].cantidad,
                              productoNombre: p.nombre,
                              productoId: p.id
                            });
                            
                            // RECALCULAR TOTAL
                            let nuevoTotal = 0;
                            nuevos.forEach((prod) => {
                              // Buscar idProd en el objeto principal o en producto
                              let prodIdCalc = Number(prod.idProd) || 0;
                              if (prodIdCalc <= 0 && prod.producto) {
                                prodIdCalc = Number((prod.producto as any).id) || Number((prod.producto as any).idProd) || 0;
                              }
        const cantidad = Number(prod.cantidad) || 0;
        const producto = productos.find((p) => getProductoId(p) === prodIdCalc);
        if (producto && producto.precio) {
          nuevoTotal += (Number(producto.precio) || 0) * cantidad;
        }
                            });
                            setTotalCalculado(nuevoTotal);
                            
                            return { ...prev, productosSeleccionados: nuevos };
                          });
                          
                          // ACTUALIZAR EL NOMBRE
                          const nombreProducto = `${p.nombre} - BS. ${(Number(p.precio) || 0).toFixed(2)}`;
                          setProductosSeleccionadosNombres(prev => {
                            const nuevosNombres = { ...prev };
                            nuevosNombres[index] = nombreProducto;
                            return nuevosNombres;
                          });
                          
                          // Cerrar el modal
                          setShowProductoModal(null);
                          
                          // Mostrar alerta
                          Alert.alert("✅ Producto seleccionado", `Producto: ${p.nombre}\nPrecio: BS. ${(Number(p.precio) || 0).toFixed(2)}`);
                        }
                      }}
                    >
                      <Text style={{ 
                        fontSize: 16, 
                        fontWeight: estaSeleccionado ? "600" : "400",
                        color: estaSeleccionado ? Colors.primaryDark : Colors.textPrimary,
                      }}>
                        {p.nombre || `Producto ${p.id}`} - BS. {(Number(p.precio) || 0).toFixed(2)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.saveButton, { marginTop: 10 }]}
              onPress={() => setShowProductoModal(null)}
            >
              <Text style={styles.saveButtonText}>Cerrar</Text>
            </TouchableOpacity>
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
  cardPrice: {
    fontSize: 16,
    color: Colors.textSecondary, // Rosa medio
    fontWeight: "600",
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  detailButton: {
    backgroundColor: Colors.primary, // Rosa pastel
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  detailButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 12,
  },
  facturaButton: {
    backgroundColor: Colors.backgroundDark, // Rosa muy claro
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  facturaButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 12,
  },
  deleteButton: {
    backgroundColor: Colors.error + "20", // Rosa pastel claro
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  deleteButtonText: {
    color: Colors.textSecondary, // Rosa medio
    fontWeight: "600",
    fontSize: 12,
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
    color: Colors.error,
    marginTop: 4,
  },
  selectedClienteContainer: {
    marginTop: 8,
    padding: 12,
    backgroundColor: "#E0F2FE", // Azul muy claro para fondo visible
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.primary, // Azul para borde visible
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  selectedClienteText: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.primaryDark, // Azul oscuro para texto muy visible
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: Colors.border, // Rosa pastel
    borderRadius: 12,
    overflow: "hidden",
  },
  picker: {
    height: 50,
  },
  productosHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  addProductoButton: {
    backgroundColor: Colors.primary, // Rosa pastel
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  addProductoButtonText: {
    color: Colors.textPrimary, // Rosa oscuro
    fontWeight: "600",
    fontSize: 12,
  },
  productoRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
    alignItems: "center",
  },
  productoSelect: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border, // Rosa pastel
    borderRadius: 12,
    overflow: "hidden",
  },
  cantidadInput: {
    width: 60,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 8,
    textAlign: "center",
    backgroundColor: Colors.backgroundLight,
    color: Colors.textPrimary,
  },
  productoInfoContainer: {
    minWidth: 80,
    alignItems: "center",
  },
  productoInfo: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: "600",
  },
  productoSubtotal: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  removeButton: {
    width: 40,
    height: 40,
    backgroundColor: Colors.error + "20", // Rosa pastel claro
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  removeButtonText: {
    color: Colors.textSecondary, // Rosa medio
    fontSize: 20,
    fontWeight: "700",
  },
  totalText: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary, // Rosa oscuro
    marginTop: 8,
    textAlign: "right",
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
  productosList: {
    marginTop: 16,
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


