import { apiGet, apiPost, apiPut, apiDelete } from "./apiClient";

// Tipo de la API real
export type PedidoItemAPI = {
  idProd: number;
  cantidad: number;
};

export type PedidoAPI = {
  idPedido: number;
  idCliente: number;
  nombreCliente?: string;
  fecha: string;
  total?: number;
  productos: Array<{
    idProd: number;
    nombreProducto?: string;
    cantidad: number;
    precio?: number;
    subtotal?: number;
  }>;
};

// Tipo interno para el frontend (compatibilidad)
export type PedidoItem = {
  idProd: number;
  cantidad: number;
};

export type Pedido = {
  id?: number;
  idPedido?: number; // Campo de la API real
  idCliente: number;
  fecha: string;
  productos: PedidoItem[];
  nombreCliente?: string;
  total?: number;
};

// Mapper: convertir de API a frontend
export const mapPedidoFromAPI = (api: PedidoAPI): Pedido => ({
  id: api.idPedido,
  idPedido: api.idPedido,
  idCliente: api.idCliente,
  fecha: api.fecha,
  nombreCliente: api.nombreCliente,
  total: api.total,
  productos: api.productos.map(p => ({
    idProd: p.idProd,
    cantidad: p.cantidad,
  })),
});

// Mapper: convertir de frontend a API (para POST)
export const mapPedidoToAPI = (pedido: Omit<Pedido, "id" | "idPedido" | "nombreCliente" | "total">): {
  idCliente: number;
  fecha: string;
  productos: PedidoItemAPI[];
} => ({
  idCliente: pedido.idCliente,
  fecha: pedido.fecha,
  productos: pedido.productos.map(p => ({
    idProd: p.idProd,
    cantidad: p.cantidad,
  })),
});

export const pedidoService = {
  listPedidos: async (): Promise<Pedido[]> => {
    const data = await apiGet("/api/pedidos");
    const pedidos = Array.isArray(data) ? data : [];
    return pedidos.map(mapPedidoFromAPI);
  },
  getPedido: async (id: number): Promise<Pedido> => {
    const data = await apiGet(`/api/pedidos/${id}`);
    return mapPedidoFromAPI(data);
  },
  addNewPedido: async (pedido: Omit<Pedido, "id" | "idPedido" | "nombreCliente" | "total">) => {
    const apiData = mapPedidoToAPI(pedido);
    console.log("📋 PAYLOAD PEDIDO (antes de POST):", JSON.stringify(apiData, null, 2));
    return apiPost("/api/pedidos", apiData);
  },
  updatePedido: async (id: number, pedido: Omit<Pedido, "id" | "idPedido" | "nombreCliente" | "total">) => {
    const apiData = mapPedidoToAPI(pedido);
    return apiPut(`/api/pedidos/${id}`, apiData);
  },
  deletePedido: (id: number) => apiDelete(`/api/pedidos/${id}`),
};

