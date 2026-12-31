/**
 * @file /src/routes/catalog.routes.js
 * @description Enrutador de catálogo: productos, presentaciones, locks, proveedores y clientes.
 */

import { Router } from 'express';
import productController from '../controllers/product.controller.js';
import productPresentationController from '../controllers/productPresentation.controller.js';
import supplierController from '../controllers/supplier.controller.js';
import customerController from '../controllers/customer.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Products
router.get('/products', requireAuth, productController.list);
router.post('/products', requireAuth, productController.create);
router.get('/products/:id', requireAuth, productController.getById);
router.patch('/products/:id', requireAuth, productController.update);
router.delete('/products/:id', requireAuth, productController.softDelete);

// Lock
router.post('/products/:id/lock', requireAuth, productController.acquireLock);
router.delete('/products/:id/lock', requireAuth, productController.releaseLock);

// Presentations (nested under product)
router.get(
  '/products/:id/presentations',
  requireAuth,
  productPresentationController.list,
);
router.post(
  '/products/:id/presentations',
  requireAuth,
  productPresentationController.create,
);
router.patch(
  '/products/:id/presentations/:pid',
  requireAuth,
  productPresentationController.update,
);
router.delete(
  '/products/:id/presentations/:pid',
  requireAuth,
  productPresentationController.delete,
);

// Suppliers
router.get('/suppliers', requireAuth, supplierController.list);
router.post('/suppliers', requireAuth, supplierController.create);
router.get('/suppliers/:id', requireAuth, supplierController.getById);
router.patch('/suppliers/:id', requireAuth, supplierController.update);
router.delete('/suppliers/:id', requireAuth, supplierController.softDelete);

// Customers
router.get('/customers', requireAuth, customerController.list);
router.post('/customers', requireAuth, customerController.create);
router.get('/customers/:id', requireAuth, customerController.getById);
router.patch('/customers/:id', requireAuth, customerController.update);
router.delete('/customers/:id', requireAuth, customerController.softDelete);

export default router;
