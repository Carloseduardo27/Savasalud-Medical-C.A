/**
 * @file /src/views/json/catalog.view.js
 * @description Capa Vista (JSON) para el módulo de catálogo.
 */

export const catalogView = {
  productOk: (product) => ({ product }),
  productList: (data, meta) => ({ data, meta }),
  presentationOk: (presentation) => ({ presentation }),
  presentationList: (presentations) => ({ presentations }),
  lockGranted: (locked_at, expires_at) => ({
    granted: true,
    locked_at,
    expires_at,
  }),
  supplierOk: (supplier) => ({ supplier }),
  supplierList: (data, meta) => ({ data, meta }),
  customerOk: (customer) => ({ customer }),
  customerList: (data, meta) => ({ data, meta }),
  message: (text) => ({ message: text }),
};

export default catalogView;
