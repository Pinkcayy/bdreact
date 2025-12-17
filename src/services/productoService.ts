import { apiGet, apiPost, apiPut, apiDelete } from "./apiClient";

// Tipo de la API real
export type ProductoAPI = {
  idProd: number;
  nombre: string;
  precio: number;
};

// Tipo interno para el frontend (compatibilidad)
export type Producto = {
  id?: number;
  idProd?: number; // Campo de la API real
  nombre: string;
  precio: number;
};

// Mapper: convertir de API a frontend
export const mapProductoFromAPI = (api: ProductoAPI): Producto => ({
  id: api.idProd,
  idProd: api.idProd,
  nombre: api.nombre,
  precio: api.precio,
});

// Mapper: convertir de frontend a API
export const mapProductoToAPI = (prod: Producto): Omit<ProductoAPI, "idProd"> => ({
  nombre: prod.nombre,
  precio: prod.precio,
});

export const productoService = {
  listProductos: async (): Promise<Producto[]> => {
    const data = await apiGet("/api/productos");
    const productos = Array.isArray(data) ? data : [];
    return productos.map(mapProductoFromAPI);
  },
  getProducto: async (id: number): Promise<Producto> => {
    const data = await apiGet(`/api/productos/${id}`);
    return mapProductoFromAPI(data);
  },
  addNewProducto: async (producto: Omit<Producto, "id" | "idProd">) => {
    const apiData = mapProductoToAPI(producto as Producto);
    return apiPost("/api/productos", apiData);
  },
  updateProducto: async (id: number, producto: Omit<Producto, "id" | "idProd">) => {
    const apiData = mapProductoToAPI(producto as Producto);
    return apiPut(`/api/productos/${id}`, apiData);
  },
  deleteProducto: (id: number) => apiDelete(`/api/productos/${id}`),
};

