import { apiGet, apiPost, apiPut, apiDelete } from "./apiClient";

// Tipo de la API real
export type FacturaAPI = {
  idFactura: number;
  idPedido: number;
  nro: string;
  fecha: string;
  total?: number;
};

// Tipo interno para el frontend (compatibilidad)
export type Factura = {
  id?: number;
  idFactura?: number; // Campo de la API real
  idPedido: number;
  fecha: string;
  nro?: string;
  total?: number;
};

// Mapper: convertir de API a frontend
export const mapFacturaFromAPI = (api: FacturaAPI): Factura => ({
  id: api.idFactura,
  idFactura: api.idFactura,
  idPedido: api.idPedido,
  fecha: api.fecha,
  nro: api.nro,
  total: api.total,
});

// Mapper: convertir de frontend a API (para POST)
export const mapFacturaToAPI = (factura: Omit<Factura, "id" | "idFactura" | "total">): {
  idPedido: number;
  fecha: string;
  nro?: string;
  total?: number;
} => ({
  idPedido: factura.idPedido,
  fecha: factura.fecha,
  nro: factura.nro,
  total: factura.total,
});

export const facturaService = {
  listFacturas: async (): Promise<Factura[]> => {
    const data = await apiGet("/api/facturas");
    const facturas = Array.isArray(data) ? data : [];
    return facturas.map(mapFacturaFromAPI);
  },
  getFactura: async (id: number): Promise<Factura> => {
    const data = await apiGet(`/api/facturas/${id}`);
    return mapFacturaFromAPI(data);
  },
  addNewFactura: async (factura: Omit<Factura, "id" | "idFactura" | "total">) => {
    const apiData = mapFacturaToAPI(factura);
    console.log("📋 PAYLOAD FACTURA (antes de POST):", JSON.stringify(apiData, null, 2));
    return apiPost("/api/facturas", apiData);
  },
  updateFactura: async (id: number, factura: Omit<Factura, "id" | "idFactura" | "total">) => {
    const apiData = mapFacturaToAPI(factura);
    return apiPut(`/api/facturas/${id}`, apiData);
  },
  deleteFactura: (id: number) => apiDelete(`/api/facturas/${id}`),
};

