import { apiGet, apiPost, apiPut, apiDelete } from "./apiClient";

// Tipo de la API real
export type ClienteAPI = {
  idCliente: number;
  nombre: string;
  email?: string;
};

// Tipo interno para el frontend (compatibilidad)
export type Cliente = {
  id?: number;
  idCliente?: number; // Campo de la API real
  nombre: string;
  email?: string;
};

// Mapper: convertir de API a frontend
export const mapClienteFromAPI = (api: ClienteAPI): Cliente => ({
  id: api.idCliente,
  idCliente: api.idCliente,
  nombre: api.nombre,
  email: api.email,
});

// Mapper: convertir de frontend a API
export const mapClienteToAPI = (cliente: Cliente): Omit<ClienteAPI, "idCliente"> => ({
  nombre: cliente.nombre,
  email: cliente.email,
});

export const clienteService = {
  listClientes: async (): Promise<Cliente[]> => {
    const data = await apiGet("/api/clientes");
    const clientes = Array.isArray(data) ? data : [];
    return clientes.map(mapClienteFromAPI);
  },
  getCliente: async (id: number): Promise<Cliente> => {
    const data = await apiGet(`/api/clientes/${id}`);
    return mapClienteFromAPI(data);
  },
  addNewCliente: async (cliente: Omit<Cliente, "id" | "idCliente">) => {
    const apiData = mapClienteToAPI(cliente as Cliente);
    return apiPost("/api/clientes", apiData);
  },
  updateCliente: async (id: number, cliente: Omit<Cliente, "id" | "idCliente">) => {
    const apiData = mapClienteToAPI(cliente as Cliente);
    return apiPut(`/api/clientes/${id}`, apiData);
  },
  deleteCliente: (id: number) => apiDelete(`/api/clientes/${id}`),
};

