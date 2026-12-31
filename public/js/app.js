/**
 * @file /public/js/app.js
 * @description Punto de entrada del frontend PWA. Bootstrap de auth, router
 * con guard real, rutas y shell.
 *
 * Fase 4.1+: catálogo + compras + ventas + stock + auditoría + dashboard + reportes + settings.
 */

import router from './core/router.js';
import authModel from './models/auth.model.js';
import authController from './controllers/auth.controller.js';
import productController from './controllers/product.controller.js';
import supplierController from './controllers/supplier.controller.js';
import customerController from './controllers/customer.controller.js';
import purchaseController from './controllers/purchase.controller.js';
import saleController from './controllers/sale.controller.js';
import stockController from './controllers/stock.controller.js';
import auditController from './controllers/audit.controller.js';
import dashboardController from './controllers/dashboard.controller.js';
import reportController from './controllers/report.controller.js';
import settingsController from './controllers/settings.controller.js';
import { renderSidebar, toggleSidebar } from './views/layout/sidebar.view.js';
import { renderHeader } from './views/layout/header.view.js';
import { renderLogin } from './views/auth/login.view.js';
import { renderForgotPassword } from './views/auth/forgotPassword.view.js';
import { renderResetPassword } from './views/auth/resetPassword.view.js';
import { renderChangePassword } from './views/auth/changePassword.view.js';
import { renderProductsList } from './views/catalog/products.view.js';
import { renderProductDetail } from './views/catalog/productDetail.view.js';
import { renderProductForm } from './views/catalog/productForm.view.js';
import { renderSuppliersList } from './views/catalog/suppliers.view.js';
import { renderSupplierDetail } from './views/catalog/supplierDetail.view.js';
import { renderSupplierForm } from './views/catalog/supplierForm.view.js';
import { renderCustomersList } from './views/catalog/customers.view.js';
import { renderCustomerDetail } from './views/catalog/customerDetail.view.js';
import { renderCustomerForm } from './views/catalog/customerForm.view.js';
import { renderPurchasesList } from './views/purchases/purchases.view.js';
import { renderPurchaseForm } from './views/purchases/purchaseForm.view.js';
import { renderPurchaseDetail } from './views/purchases/purchaseDetail.view.js';
import { renderSalesList } from './views/sales/sales.view.js';
import { renderSaleForm } from './views/sales/saleForm.view.js';
import { renderSaleDetail } from './views/sales/saleDetail.view.js';
import { renderStockList } from './views/stock/stock.view.js';
import { renderKardex } from './views/stock/kardex.view.js';
import { renderReorder } from './views/stock/reorder.view.js';
import { renderAuditList } from './views/audit/audit.view.js';
import { renderAuditDetail } from './views/audit/auditDetail.view.js';
import { renderDashboard } from './views/dashboard/dashboard.view.js';
import { renderReports } from './views/reports/reports.view.js';
import { renderSettings } from './views/settings/settings.view.js';
import { initTheme, getTheme, toggleThemeAndRerender } from './utils/theme.js';
import { h, clear } from './utils/dom.js';

// ==== Vistas placeholder ====

const renderHomePlaceholder = (mount) => {
  clear(mount);
  mount.appendChild(
    h('div', { class: 'page' }, [
      h('div', { class: 'page-header' }, [
        h('h1', { class: 'page-title' }, ['Inicio']),
      ]),
      h('div', { class: 'card' }, [
        h('p', {}, [
          'Fase 4.1 lista: reportes JSON disponibles en el menú lateral. ' +
            'Exportación PDF/CSV llega en Fases 4.2-4.3.',
        ]),
      ]),
    ]),
  );
};

const renderNotFound = (mount) => {
  clear(mount);
  mount.appendChild(
    h('div', { class: 'page empty-state' }, [
      h('h1', { class: 'empty-state__title' }, ['Página no encontrada']),
      h('p', { class: 'empty-state__hint' }, [
        'La ruta solicitada no existe. ',
        h('a', { href: '#/' }, ['Volver al inicio']),
      ]),
    ]),
  );
};

// ==== Controllers locales (home + 404) ====

const homeController = async ({ view, mount }) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'app';

  renderSidebar({
    user: authModel.getCurrentUser(),
    onLogout: () => authController.logout(),
  });
  renderHeader({
    title: 'Inicio',
    theme: getTheme(),
    onToggleTheme: toggleThemeAndRerender,
    onToggleSidebar: toggleSidebar,
  });

  view(mount);
};

const notFoundController = async ({ view, mount }) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'app';

  renderSidebar({
    user: authModel.getCurrentUser(),
    onLogout: () => authController.logout(),
  });
  renderHeader({
    title: 'No encontrado',
    theme: getTheme(),
    onToggleTheme: toggleThemeAndRerender,
    onToggleSidebar: toggleSidebar,
  });

  view(mount);
};

// ==== Rutas ====

// --- Auth (públicas) ---
router.register('/login', {
  controller: authController.loginPage,
  view: renderLogin,
  title: 'Ingresar',
});

router.register('/forgot-password', {
  controller: authController.forgotPasswordPage,
  view: renderForgotPassword,
  title: 'Recuperar contraseña',
});

router.register('/reset-password', {
  controller: authController.resetPasswordPage,
  view: renderResetPassword,
  title: 'Nueva contraseña',
});

router.register('/change-password', {
  controller: authController.changePasswordPage,
  view: renderChangePassword,
  title: 'Cambiar contraseña',
  auth: true,
});

// --- Home ---
router.register('/', {
  controller: homeController,
  view: renderHomePlaceholder,
  title: 'Inicio',
  auth: true,
});

// --- Dashboard ---
router.register('/dashboard', {
  controller: dashboardController.dashboardPage,
  view: renderDashboard,
  title: 'Dashboard',
  auth: true,
});

// --- Products ---
router.register('/products/new', {
  controller: productController.productNewPage,
  view: renderProductForm,
  title: 'Nuevo producto',
  auth: true,
});

router.register('/products/:id/edit', {
  controller: productController.productEditPage,
  view: renderProductForm,
  title: 'Editar producto',
  auth: true,
});

router.register('/products/:id', {
  controller: productController.productDetailPage,
  view: renderProductDetail,
  title: 'Producto',
  auth: true,
});

router.register('/products', {
  controller: productController.productsListPage,
  view: renderProductsList,
  title: 'Productos',
  auth: true,
});

// --- Suppliers ---
router.register('/suppliers/new', {
  controller: supplierController.supplierNewPage,
  view: renderSupplierForm,
  title: 'Nuevo proveedor',
  auth: true,
});

router.register('/suppliers/:id/edit', {
  controller: supplierController.supplierEditPage,
  view: renderSupplierForm,
  title: 'Editar proveedor',
  auth: true,
});

router.register('/suppliers/:id', {
  controller: supplierController.supplierDetailPage,
  view: renderSupplierDetail,
  title: 'Proveedor',
  auth: true,
});

router.register('/suppliers', {
  controller: supplierController.suppliersListPage,
  view: renderSuppliersList,
  title: 'Proveedores',
  auth: true,
});

// --- Customers ---
router.register('/customers/new', {
  controller: customerController.customerNewPage,
  view: renderCustomerForm,
  title: 'Nuevo cliente',
  auth: true,
});

router.register('/customers/:id/edit', {
  controller: customerController.customerEditPage,
  view: renderCustomerForm,
  title: 'Editar cliente',
  auth: true,
});

router.register('/customers/:id', {
  controller: customerController.customerDetailPage,
  view: renderCustomerDetail,
  title: 'Cliente',
  auth: true,
});

router.register('/customers', {
  controller: customerController.customersListPage,
  view: renderCustomersList,
  title: 'Clientes',
  auth: true,
});

// --- Purchases ---
router.register('/purchases/new', {
  controller: purchaseController.purchaseNewPage,
  view: renderPurchaseForm,
  title: 'Nueva compra',
  auth: true,
});

router.register('/purchases/:id', {
  controller: purchaseController.purchaseDetailPage,
  view: renderPurchaseDetail,
  title: 'Detalle de compra',
  auth: true,
});

router.register('/purchases', {
  controller: purchaseController.purchasesListPage,
  view: renderPurchasesList,
  title: 'Compras',
  auth: true,
});

// --- Sales ---
router.register('/sales/new', {
  controller: saleController.saleNewPage,
  view: renderSaleForm,
  title: 'Nueva venta',
  auth: true,
});

router.register('/sales/:id', {
  controller: saleController.saleDetailPage,
  view: renderSaleDetail,
  title: 'Detalle de venta',
  auth: true,
});

router.register('/sales', {
  controller: saleController.salesListPage,
  view: renderSalesList,
  title: 'Ventas',
  auth: true,
});

// --- Stock ---
router.register('/stock/reorder', {
  controller: stockController.reorderPage,
  view: renderReorder,
  title: 'Reorden',
  auth: true,
});

router.register('/stock/:productId/kardex', {
  controller: stockController.kardexPage,
  view: renderKardex,
  title: 'Kardex',
  auth: true,
});

router.register('/stock', {
  controller: stockController.stockListPage,
  view: renderStockList,
  title: 'Stock',
  auth: true,
});

// --- Audit ---
router.register('/audit/:id', {
  controller: auditController.auditDetailPage,
  view: renderAuditDetail,
  title: 'Detalle de auditoría',
  auth: true,
});

router.register('/audit', {
  controller: auditController.auditListPage,
  view: renderAuditList,
  title: 'Auditoría',
  auth: true,
});

// --- Reports ---
router.register('/reports', {
  controller: reportController.reportsPage,
  view: renderReports,
  title: 'Reportes',
  auth: true,
});

// --- Settings ---
router.register('/settings', {
  controller: settingsController.settingsPage,
  view: renderSettings,
  title: 'Configuración',
  auth: true,
});

// --- 404 ---
router.registerNotFound({
  controller: notFoundController,
  view: renderNotFound,
  title: 'No encontrado',
});

// ==== Guard global ====

const PUBLIC_ROUTES = ['/login', '/forgot-password', '/reset-password'];
const isPublicRoute = (path) => PUBLIC_ROUTES.includes(path);

router.beforeEach(async (to) => {
  const isAuth = authModel.isAuthenticated();
  const isPublic = isPublicRoute(to.path);

  if (isAuth && to.path === '/login') {
    router.navigate('/');
    return false;
  }

  if (!isAuth && !isPublic) {
    router.navigate('/login');
    return false;
  }

  return true;
});

// ==== Boot ====

const boot = async () => {
  const mount = document.getElementById('view');
  if (!mount) {
    console.error('[app] #view no encontrado en index.html');
    return;
  }

  initTheme();

  try {
    await authModel.bootstrap();
  } catch (err) {
    console.warn('[app] auth bootstrap failed:', err?.message);
  }

  router.start(mount);
};

// ==== Service Worker ====

const registerSw = () => {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[app] SW registration failed:', err.message);
    });
  });
};

registerSw();
boot();
