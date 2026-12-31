# PLAN MAESTRO DE FASES — PWA Inventario Fiscal

> Documento vivo. Actualizar al cierre de cada sub-fase.
> Última actualización: al cierre de Fase 4.1 — 🎯 REPORTES JSON COMPLETOS
> Convención de estado: ✅ CERRADA · ⏳ EN CURSO · 📋 PENDIENTE · 🔜 POST-MVP

---

## Estado actual del proyecto

| Fase | Sub-fase | Estado |
| ---- | -------- | ------ |
| 0 | Fundaciones | ✅ CERRADA |
| 1.1 | Autenticación | ✅ CERRADA |
| 1.2.1 | Products + Presentations + Lock | ✅ CERRADA |
| 1.2.2 | Suppliers + Customers | ✅ CERRADA |
| 1.3 | Compras con blindaje fiscal | ✅ CERRADA |
| 1.4 | Stock derivado | ✅ CERRADA |
| 1.5 | Ventas con PEPS | ✅ CERRADA |
| 1.6 | Auditoría básica | ✅ CERRADA |
| 🏁 | **MVP COMPLETO** | ✅ **CERRADO** |
| 5.1 | Infraestructura frontend | ✅ CERRADA |
| 5.2 | Auth frontend | ✅ CERRADA |
| 5.3 | Catálogo frontend | ✅ CERRADA |
| 5.4 | Compras frontend | ✅ CERRADA |
| 5.5 | Ventas frontend | ✅ CERRADA |
| 5.6 | Stock/Conteos/Auditoría frontend | ✅ CERRADA |
| 🎯 | **FASE 5 COMPLETA** | ✅ **CERRADA** |
| 4.0 | Dashboard ejecutivo (gráficos SVG) | ✅ CERRADA |
| 🎯 | **DASHBOARD COMPLETO** | ✅ **CERRADO** |
| 4.1 | Reportes JSON | ✅ CERRADA |
| 🎯 | **REPORTES JSON COMPLETOS** | ✅ **CERRADO** |
| 4.2 | Reportes PDF | 📋 PRÓXIMA |
| 4.3 | Reportes CSV (opcional) | 📋 PENDIENTE |

**Tests actuales:** 122 pass / 0 fail / 125 skipped (116 unit + 6 MVC estáticos)
**Backend tests completos:** 241 (116 unit + 125 integration, requieren `RUN_INTEGRATION_TESTS=1`)
**BD:** 25 tablas · 1 vista · 4 migraciones aplicadas
**Usuarios:** 3 admins sembrados
**Estado:** **MVP + FRONTEND + DASHBOARD + REPORTES JSON COMPLETOS** ✅

---

## FASE 0 — FUNDACIONES ✅ CERRADA

**Objetivo:** base técnica sobre la que se construye todo.

**Entregado:**
- Estructura MVC backend (`/src`) + frontend (`/public`)
- `env.js` con validación fail-fast
- `db.js` con `query` + `withTransaction`
- 4 migraciones SQL (001-004) con todas las tablas del proyecto
- Trigger de inmutabilidad fiscal + índice único de facturas
- Endpoint `/health` (route → controller → view)
- `errorHandler` + `requestLogger` centralizados
- `migrate.js` idempotente
- Documentación `docs/FASE_0_VERIFICACION.md`

**Criterios de cierre:** ✅ los 5 chequeos de aceptación cumplidos.

---

## FASE 1 — NÚCLEO OPERATIVO MVP

**Objetivo:** los 3 socios pueden operar el negocio día a día.
**Dependencias:** Fase 0 cerrada.

### Fase 1.1 — Autenticación ✅ CERRADA

**Entregado:**
- `POST /api/auth/login`, `logout`, `forgot-password`, `reset-password`, `change-password`
- `GET /api/auth/me`
- Cookie `sid` HttpOnly, SameSite=Strict, Secure (prod), 7 días
- Sesiones en tabla `sessions`
- bcrypt cost 12
- Rate limiter auth solo en prod (10/15min)
- Seed 3 admins idempotente (`npm run seed:admins`)
- Audit log en login/logout/forgot/reset/change
- Anti-enumeración (mismo error para email/password inexistentes)
- `requireAuth` middleware
- Tests: 19 unit + 14 integration = 33 ✅

**Criterios de cierre:** ✅ todos cumplidos.

---

### Fase 1.2 — Catálogo

#### Fase 1.2.1 — Products + Presentations + Lock ✅ CERRADA

**Entregado:**
- 16 archivos nuevos + 2 modificados (`catalog.routes.js`, `server.js`)
- 11 endpoints bajo `/api/catalog/products/*`
- CRUD products (SKU único, barcode único, version optimista, soft delete)
- Lock concurrente (`product_locks`, TTL 15min, auto-cleanup al reclamar)
- CRUD product_presentations (nested, `factor > 0`, name único por producto)
- Audit log en toda mutación
- Tests: 20 unit + 21 integration = 41 ✅

**Criterios de cierre:**
- [x] SKU duplicado → 409 `DUPLICATE_SKU`
- [x] Barcode duplicado → 409 `DUPLICATE_BARCODE`
- [x] Version incorrecta en PATCH → 409 `CONCURRENT_EDIT`
- [x] Lock concurrente → 423 `PRODUCT_LOCKED` con info del holder
- [x] Lock expira a los 15 min
- [x] Soft delete (`active=false`, visible con `?includeInactive=true`)
- [x] Factor ≤ 0 → 422
- [x] Todos los endpoints requieren auth (401 sin cookie)
- [x] Tests unit + integration pasando

#### Fase 1.2.2 — Suppliers + Customers ✅ CERRADA

**Entregado:**
- 12 archivos nuevos + 2 modificados (`catalog.routes.js`, `catalog.view.js`)
- 10 endpoints: suppliers CRUD (5) + customers CRUD (5)
- RIF venezolano regex `^[JGVEP]-\d{8}-\d$`
  - Obligatorio en suppliers (con unicidad → 409 `DUPLICATE_RIF`)
  - Opcional en customers (null permitido, NO único)
- Soft delete con `includeInactive`
- Audit log en toda mutación
- Tests: 18 unit + 19 integration = 37 ✅

**Criterios de cierre:**
- [x] RIF proveedor inválido → 422 `VALIDATION_FAILED`
- [x] RIF duplicado en suppliers → 409 `DUPLICATE_RIF`
- [x] Customer RIF opcional (null permitido)
- [x] Customer RIF NO único (permitido repetir)
- [x] Soft delete funcional en ambos
- [x] Todos los endpoints requieren auth

---

### Fase 1.3 — Compras con blindaje fiscal ✅ CERRADA

**Dependencias:** 1.2.1 y 1.2.2 cerradas.
**Riesgo:** el módulo de mayor criticidad fiscal del MVP.

**Entregado:**
- 17 archivos nuevos + 4 modificados
- 11 endpoints funcionales
- `purchase.validator.js`: 5 campos fiscales + RIF regex + N° Control regex + fecha ISO
- `purchaseMetadata.validator.js`: normalización (lowercase, sin diacríticos, sin special chars, max 80, no duplicados)
- `purchase.calculator.js`: **Opción B** — flete prorrateado por valor + IVA por item + último item absorbe remainder + round4
- `purchase.service.js`: transacción atómica completa
- `GET /api/purchases/:id/pdf` (PDFKit) con 2 bloques visualmente diferenciados
- Tests: 44 unit + 21 integration = 65 nuevos ✅

**Criterios de cierre:**
- [x] Compra sin 5 campos fiscales → 422 `FISCAL_VALIDATION_FAILED`
- [x] RIF inválido → 422
- [x] N° Control inválido → 422
- [x] Fecha mal formada → 422
- [x] Factura duplicada (mismo RIF + invoice_number) → 409 `DUPLICATE_INVOICE`
- [x] Metadatos normalizados
- [x] Metadatos duplicados → 422
- [x] Compra feliz → 201 + stock_lots + movements + stock_balances
- [x] Concurrencia OK (2 compras simultáneas → 1 ok, 1 409)
- [x] Trigger inmutabilidad fiscal funcional
- [x] PDF con 2 bloques diferenciados
- [x] Audit log en cada compra
- [x] Flete prorrateado por valor (Opción B) verificado matemáticamente

---

### Fase 1.4 — Stock derivado ✅ CERRADA

**Regla crítica (§4.1):** sin escritura directa — solo lectura de `stock_balances` y `movements`.

**Entregado:**
- 5 archivos nuevos + 2 modificados (`stock.routes.js`, `server.js`)
- 3 endpoints de solo lectura:
  - `GET /api/stock` (listado con filtros: category, warehouse_id, search, includeZero, includeInactive, page, limit)
  - `GET /api/stock/:productId/kardex` (movimientos paginados con filtros: fecha_desde, fecha_hasta, tipo)
  - `GET /api/stock/reorder` (productos bajo `punto_reorden` con `suggested_qty`)
- `stock_status` calculado: `zero` | `low` | `reorder` | `ok`
- `suggested_qty = max(punto_reorden - qty_available, 0)`
- Tests: 17 integración nuevos ✅

**Criterios de cierre:**
- [x] GET `/api/stock` sin auth → 401
- [x] GET `/api/stock` happy → solo stock > 0 por default
- [x] `stock_status` calculado correctamente
- [x] Filtro `category` funcional
- [x] Filtro `includeZero` funcional (default false)
- [x] Filtro `includeInactive` funcional (default false)
- [x] GET `/api/stock/:id/kardex` happy → 200 con product + movements
- [x] Kardex con filtros fecha + tipo funcional
- [x] GET `/api/stock/reorder` happy → productos bajo punto_reorden
- [x] No hay endpoints de escritura de stock

---

### Fase 1.5 — Ventas con PEPS ✅ CERRADA

**Riesgo:** concurrencia + costeo FIFO.

**Entregado:**
- `fifo.service.js` con `SELECT ... FOR UPDATE SKIP LOCKED`
- `sale.service.js`: transacción atómica completa
- `POST /api/sales`, `GET /api/sales` (filtros: customer_id, fecha_desde, fecha_hasta), `GET /api/sales/:id`
- `sale.view.js`: `created`, `detail`, `list`
- Tests: 15 unit + 19 integration + 4 concurrencia real = 38 nuevos ✅

**Criterios de cierre:**
- [x] Venta sin stock → 409 `INSUFFICIENT_STOCK`
- [x] Venta con stock parcial → 409 (no consume parcial)
- [x] 2 ventas simultáneas del último lote → 1 ok, 1 409
- [x] Costeo FIFO verificado (consume más viejo primero)
- [x] Corte de lotes verificado (venta consume de 2 lotes)
- [x] `costo_peps_total` y `margen` calculados correctamente
- [x] Obsequio (unit_price=0) permitido con margen negativo
- [x] Audit log en cada venta
- [x] `FOR UPDATE SKIP LOCKED` validado con concurrencia real
- [x] `stock_balances` nunca negativo bajo carga

---

### Fase 1.6 — Auditoría básica ✅ CERRADA

**Entregado:**
- `GET /api/audit` (filtros: entity_type, entity_id, user_id, action, fecha_desde, fecha_hasta, page, limit)
  - Cada row incluye `user: { id, email, nombre }` enriquecido
  - `diff` devuelto como objeto JSON (parseado del JSONB)
- `GET /api/audit/:id` (detalle con `diff` deserializado)
- `audit_log` NO permite DELETE (inmutable por diseño §9.3)
- Tests: 10 integración nuevos ✅

**Criterios de cierre:**
- [x] GET `/api/audit` sin auth → 401
- [x] GET `/api/audit` happy → listado paginado con `user` enriquecido
- [x] Filtros entity_type / action / entity_id funcionales
- [x] Filtro fecha_desde futura → 0 rows
- [x] GET `/api/audit/:id` happy → detalle con `diff` deserializado
- [x] `diff: null` cuando no hay cambios
- [x] GET `/api/audit/:id` inexistente → 404 `AUDIT_NOT_FOUND`
- [x] `audit_log` NO permite DELETE

---

### 🏁 HITO: MVP COMPLETO ✅ ALCANZADO

**Estado:** ✅ **MVP BACKEND COMPLETO** (fecha: 24/12/2026)

- ✅ Fases 1.1 a 1.6 cerradas
- ✅ PDF de compra funcionando con 2 bloques diferenciados
- ✅ Todos los criterios §17 verificados
- ✅ Retención histórica (audit_log + purchases sin DELETE)
- ✅ **241 tests backend pasando** (116 unit + 125 integration)
- ✅ Backend listo para operar vía API REST

**Criterios §17 verificados:**
- ✅ Los 3 socios pueden iniciar sesión y recuperar clave
- ✅ Compra solo se registra con 5 campos fiscales completos y válidos
- ✅ Sin datos fiscales → 422 y no persiste
- ✅ RIF+Nº Factura duplicado → 409 y no persiste
- ✅ Metadatos clave-valor opcionales sin bloquear guardado
- ✅ Auditoría muestra ambos bloques (fiscal + metadatos)
- ✅ PDF de compra contiene ambos bloques completos
- ✅ 5 campos fiscales inmutables tras registro (trigger BD + verificación)
- ✅ Stock calculado exclusivamente por movimientos
- ✅ PEPS (FIFO) con costo real (base + flete + IVA prorrateado)
- ✅ Bloqueo de stock negativo (validado con concurrencia real)
- ✅ Exportación PDF de compra (5 reportes obligatorios van en Fase 4)

---

## FASE 5 — FRONTEND PWA (MVC vanilla) ✅ CERRADA

**Dependencias:** Fase 1 cerrada (MVP backend completo).

### Fase 5.1 — Infraestructura frontend ✅ CERRADA

**Entregado:**
- `public/index.html` — shell real (sidebar + header + main + toasts + modal-root)
- `public/css/{base,layout,components}.css` — variables CSS, layout responsive, componentes
- `public/manifest.webmanifest` + `public/assets/icons/icon.svg` — PWA instalable
- `public/sw.js` — Service Worker pasivo (Fase 6 completa)
- `public/js/core/{api,eventBus,router,sync}.js` — HTTP, Pub/Sub, hash router, sync placeholder
- `public/js/utils/{dom,format,validators}.js` — helpers DOM, formatters, validators
- `public/js/views/layout/{sidebar,header}.view.js` — menú lateral + header
- `public/js/views/components/{toast,modal}.view.js` — notificaciones + modal/confirm
- `public/js/views/auth/login.view.js` — placeholder (lógica real en 5.2)
- `public/js/app.js` — bootstrap del router + shell
- `tests/mvc.static.test.js` — 6 reglas MVC estáticas (adelanto de Fase 10.2)

**Criterios de cierre:** ✅ todos cumplidos.

### Fase 5.2 — Módulo Auth frontend ✅ CERRADA

**Entregado:**
- `public/js/models/auth.model.js` — `bootstrap()`, `login()`, `logout()`, `forgotPassword()`, `resetPassword()`, `changePassword()`, `getCurrentUser()`, `isAuthenticated()`, `isBootstrapped()`
- `public/js/controllers/auth.controller.js` — `loginPage`, `forgotPasswordPage`, `resetPasswordPage`, `changePasswordPage`, `logout`
- `public/js/views/auth/login.view.js` — vista real con loading + error inline
- `public/js/views/auth/forgotPassword.view.js`
- `public/js/views/auth/resetPassword.view.js`
- `public/js/views/auth/changePassword.view.js`
- `public/js/app.js` — guard real, `boot()` async con `bootstrap()`, rutas auth, logout real
- `public/css/layout.css` — `data-view="auth"` y `data-view="loading"` ocultan chrome

**Criterios de cierre:** ✅ todos cumplidos.

### Fase 5.3 — Módulo Catálogo frontend ✅ CERRADA

**Entregado:**
- `public/js/models/{product,presentation,supplier,customer}.model.js`
- `public/js/controllers/_chrome.js` — helper compartido
- `public/js/controllers/{product,supplier,customer}.controller.js` — 12 páginas
- `public/js/views/catalog/*` — 9 vistas (products/suppliers/customers con detail + form)
- `public/js/app.js` — 12 rutas nuevas

**Criterios de cierre:** ✅ todos cumplidos.

### Fase 5.4 — Módulo Compras frontend ✅ CERRADA

**Entregado:**
- `public/js/utils/purchaseCalculator.js` — réplica exacta de `purchase.calculator.js` (Opción B)
- `public/js/models/purchase.model.js`
- `public/js/controllers/purchase.controller.js`
- `public/js/views/purchases/{purchases,purchaseDetail,purchaseForm,fiscalBlock,metadataBlock}.view.js`
- `public/js/app.js` — 3 rutas nuevas

**Criterios de cierre:** ✅ todos cumplidos.

### Fase 5.5 — Módulo Ventas frontend ✅ CERRADA

**Entregado:**
- `public/js/models/sale.model.js` + `stock.model.js`
- `public/js/controllers/sale.controller.js`
- `public/js/views/sales/{sales,saleDetail,saleForm}.view.js`
- `public/js/app.js` — 3 rutas nuevas

**Criterios de cierre:** ✅ todos cumplidos.

### Fase 5.6 — Módulo Stock/Conteos/Auditoría frontend ✅ CERRADA

**Entregado:**
- `public/js/models/audit.model.js`
- `public/js/controllers/{stock,audit}.controller.js`
- `public/js/views/stock/{stock,kardex,reorder}.view.js`
- `public/js/views/audit/{audit,auditDetail}.view.js`
- `public/js/app.js` — 5 rutas nuevas

**Criterios de cierre Fase 5:** ✅ TODOS CUMPLIDOS

---

## FASE 2 — OPERACIONES EXTENDIDAS 📋

**Dependencias:** Fase 1 cerrada.

### Fase 2.1 — Devoluciones 📋
- 2.1.1 Devoluciones de clientes (`vendible` → reingresa stock, `dañada` → merma)
- 2.1.2 Devoluciones a proveedores (descuenta stock, ajusta saldos pendientes)
- Reversal de lotes PEPS
- Audit log

### Fase 2.2 — Mermas 📋
- 2.2.1 `Loss service` (motivo obligatorio + foto obligatoria en `daño`/`rotura`)
- 2.2.2 Upload de fotos (`multer` memoryStorage + 5MB + Render Disk `/data`)
- 2.2.3 Vista de foto en detalle
- Audit log

### Fase 2.3 — Ajustes auditados 📋
- 2.3.1 `Adjustment service` con motivo obligatorio
- 2.3.2 Integración con conteos (Fase 3)
- Audit log

---

## FASE 3 — CONTEOS FÍSICOS Y CÍCLICOS 📋

**Dependencias:** Fase 2.3 cerrada.

### Fase 3.1 — Counts CRUD 📋
- `POST /api/counts` (open)
- `GET /api/counts` (list + filtros)
- `GET /api/counts/:id`
- `PATCH /api/counts/:id` (cerrar → `status='closed'`, `closed_at`, `closed_by`)

### Fase 3.2 — Count items 📋
- `POST /api/counts/:id/items` (bulk: qty_physical por producto)
- `GET /api/counts/:id/items` (con qty_system, qty_physical, difference)
- Cierre de conteo → generación automática de ajustes por diferencia

### Fase 3.3 — Conteos cíclicos 📋
- Filtros por categoría / producto específico al abrir conteo
- Múltiples conteos activos simultáneos
- Reporte de diferencias

---

## FASE 4 — DASHBOARD Y REPORTES

### Fase 4.0 — Dashboard ejecutivo con gráficos (SVG nativo) ✅ CERRADA

**Objetivo:** pantalla `#/dashboard` con 4 KPIs + 2 sparklines + 1 gráfico de productos sin movimiento + dark mode toggle.

**Decisiones tomadas (feedback cliente 28/12/2026):**
- **Gráficos en SVG nativo** — sin Chart.js, sin D3, sin librerías. Coherente con "vanilla JS" (§10.7)
- **4 KPIs** + **1 gráfico** (productos sin movimiento)
- **Home en `#/`** — Dashboard como item separado del sidebar
- **Dark mode** con toggle en header + persistencia localStorage + auto-detect

**Entregado:**

**Backend:**
- `src/models/services/dashboard.service.js` — 7 queries paralelas via `Promise.all`
  - `getVentasHoy`, `getVentasAyer`, `getVentasPeriodo`, `getVentasPeriodoAnterior`
  - `getStockCritico` (con `COUNT(*) OVER()`)
  - `getProductosSinMovimiento` (con `money_stuck` real de lotes activos)
  - `getVentasPorDia` (generate_series para días continuos)
- `src/views/json/dashboard.view.js`
- `src/controllers/reports.controller.js` — `getDashboard`
- `src/routes/reports.routes.js` — `GET /api/reports/dashboard?range=7d|30d|90d`
- `src/server.js` — mount `/api/reports`

**Frontend:**
- `public/js/models/dashboard.model.js`
- `public/js/controllers/dashboard.controller.js`
- `public/js/views/dashboard/dashboard.view.js` — 4 KPI + 2 sparklines + chart + range selector + refresh button
- `public/js/utils/charts.js` — SVG nativo: `createHorizontalBarChart` + `createSparkline` + `getColors()` dinámico
- `public/js/utils/theme.js` — `getTheme()`, `setTheme()`, `toggleTheme()`, `initTheme()`, `toggleThemeAndRerender()`
- `public/js/views/layout/header.view.js` — botón toggle tema (🌙/☀️)
- `public/js/controllers/_chrome.js` — theme + onToggleTheme
- `public/js/app.js` — `initTheme()` en `boot()`, ruta `/dashboard`
- `public/css/base.css` — `[data-theme="dark"]` vars + `@media (prefers-color-scheme: dark)`
- `public/css/components.css` — dark overrides

**Criterios de cierre:** ✅ todos cumplidos (validado con datos reales — incluido obsequio con margen negativo del 29/12).

---

### Fase 4.1 — Reportes JSON ✅ CERRADA

**Dependencias:** Fase 4.0 cerrada.

**Objetivo:** 4 reportes JSON (stock, kardex, compras, ventas) con datos agregados + tablas full (sin paginar) + filtros por query. Counts → diferido a Fase 3.

**Entregado:**

**Backend:**
- `src/models/services/reports.service.js` — 4 funciones puras:
  - `getStockReport({ includeZero, includeInactive })` → summary + items + by_category
  - `getKardexReport({ product_id, fecha_desde, fecha_hasta })` → opening_balance + movements con running_balance + closing_balance + total_in/out
  - `getPurchasesReport({ fecha_desde, fecha_hasta, supplier_rif })` → summary + items + by_supplier
  - `getSalesReport({ fecha_desde, fecha_hasta, customer_id })` → summary (con margen_pct) + items + by_day + by_product
- `src/views/json/reports.view.js` — pass-through formatter (4 exports)
- `src/controllers/reports.controller.js` — +4 métodos (`getStockReport`, `getKardexReport`, `getPurchasesReport`, `getSalesReport`) con validaciones (product_id → 422 si falta, 404 si no existe; customer_id opcional entero positivo)
- `src/routes/reports.routes.js` — +4 rutas (todas con `requireAuth`):
  - `GET /api/reports/stock`
  - `GET /api/reports/kardex`
  - `GET /api/reports/purchases`
  - `GET /api/reports/sales`

**Frontend:**
- `public/js/models/report.model.js` — 4 HTTP wrappers
- `public/js/controllers/report.controller.js` — `reportsPage` con tabs + filtros por query + carga de dropdowns (products para kardex, customers para sales)
- `public/js/views/reports/reports.view.js` — 4 tabs (`Stock`, `Kardex`, `Compras`, `Ventas`) con:
  - KPI grid (5 cards por tab)
  - Tabla de categorías / por proveedor / por día / por producto
  - Tabla principal (productos / movimientos / compras / ventas)
  - Filtros en form (checkboxes, dates, dropdowns, input RIF)
  - Links clickeables a `#/purchases/N` y `#/sales/N`
  - Badges de margen (verde success / rojo danger)
  - Empty states + error states
- `public/js/views/layout/sidebar.view.js` — item "Reportes" en grupo Control (`#/reports`, icon `barChart`)
- `public/js/app.js` — import controller + view, ruta `/reports` (auth required)

**Criterios de cierre:**
- [x] `GET /api/reports/stock` → 200 con `summary.{total_products, total_units, total_value, low_stock_count, out_of_stock_count, by_category[]}` + `items[]` con `stock_status`, `avg_cost`, `total_value`
- [x] `GET /api/reports/kardex?product_id=N` → 200 con `product`, `summary.{opening_balance, closing_balance, total_in, total_out, total_movements}`, `movements[]` con `running_balance`
- [x] `GET /api/reports/purchases` → 200 con `summary.{total_purchases, total_amount, by_supplier[]}`, `items[]` con `items_count`
- [x] `GET /api/reports/sales` → 200 con `summary.{total_sales, total_amount, total_costo_peps, total_margen, margen_pct, by_day[], by_product[]}`
- [x] Kardex sin product_id → 422 `VALIDATION_FAILED`
- [x] Kardex con product inexistente → 404 `PRODUCT_NOT_FOUND`
- [x] Kardex con filtros fecha → 200
- [x] Sales con filtros fecha → 200
- [x] Consistencia: `stock.qty_available` == `kardex.closing_balance` para el mismo producto (verificado con datos reales: Alcohol 0 == 0)
- [x] Frontend: sidebar item "Reportes" visible, click → `#/reports`
- [x] 4 tabs funcionales con cambio por click
- [x] Tab Stock: 5 KPIs + tabla Por categoría + tabla Productos + filtros includeZero/includeInactive
- [x] Tab Kardex: dropdown producto + empty state inicial + al seleccionar muestra product card + 5 KPIs + 6 movimientos
- [x] Tab Compras: 5 KPIs + tabla Por proveedor + tabla Compras (N° linkeable)
- [x] Tab Ventas: 5 KPIs + tabla Por día + tabla Por producto + tabla Ventas (N° linkeable)
- [x] Margen con badge verde (positivo) / rojo (negativo)
- [x] Datos reales del QA: 6 compras ($952), 6 ventas ($1100), margen $355 (32.3%), día 29/12 con **-160** rojo, Alcohol con **-76** rojo, Guantes con **+551** verde
- [x] Persistencia: F5 mantiene tab activo
- [x] Dark mode se ve bien en los 4 tabs
- [x] F12 Console limpia (0 errores)
- [x] `npm test` → 122 pass / 0 fail / 125 skipped
- [x] `mvc.static.test.js` → 6/6 pass
- [x] Snapshot `fase-4.1` generado

**Nota:** `counts` diferido a Fase 3 (necesita datos de conteos). Cuando se implemente Fase 3 se agrega `GET /api/reports/counts`.

---

### Fase 4.2 — Reportes PDF 📋 PRÓXIMA

**Dependencias:** Fase 4.1 cerrada.

**Objetivo:** exportación PDF de los 4 reportes + exportación de compras (ya existente en 1.3.5).

**Plan estimado:**
- **Backend:** `src/views/pdf/{stock,kardex,purchases,sales}.view.js` (4 nuevos) + `GET /api/reports/:type/pdf` (4 rutas)
- **Frontend:** botón "📄 Descargar PDF" en cada tab de `#/reports` + `report.model.js` método `pdfUrl(type, filters)`
- Layout profesional: header con logo + brand + fecha + paginación + footer + totales + gráficos relevantes

**Criterios de cierre:**
- [ ] 4 PDFs generados correctamente (verificación `%PDF-` + `%%EOF` + size > 500 bytes)
- [ ] Stock PDF con tabla completa + by_category
- [ ] Kardex PDF con opening + movements + closing
- [ ] Purchases PDF con campos fiscales + items + totales
- [ ] Sales PDF con PEPS + margen + by_day + by_product
- [ ] Botón "Descargar PDF" en cada tab del frontend
- [ ] Dark mode: PDF siempre en claro (es para imprimir)
- [ ] Snapshot `fase-4.2` generado

---

### Fase 4.3 — Exportación CSV (opcional) 📋

**Dependencias:** Fase 4.2 cerrada.

- `GET /api/reports/:type/csv` para los 4 reportes
- Content-Type text/csv + `Content-Disposition: attachment; filename="..."`

---

## FASE 6 — PWA COMPLETA (offline + push) 📋

**Dependencias:** Fase 5 cerrada.

### Fase 6.1 — Service Worker 📋
- `sw.js` con estrategias: cache-first, stale-while-revalidate, network-only
- `CACHE_NAME` versionado
- Auto-actualización

### Fase 6.2 — Manifest + assets 📋
- `manifest.webmanifest` completo
- Iconos 192, 512, maskable
- Splash screens

### Fase 6.3 — Offline-first 📋
- IndexedDB para consultas offline
- Cola de sincronización para conteos
- `Background Sync API`
- Detección online/offline en UI

### Fase 6.4 — Notificaciones Push 📋
- VAPID setup
- Endpoint `POST /api/push/subscribe`
- Triggers: stock bajo, punto reorden, conflicto de sync
- `web-push` desde backend

---

## FASE 7 — JOBS Y AUTOMATIZACIÓN 📋

**Dependencias:** Fase 1 + Fase 6.4.

### Fase 7.1 — Reorder job 📋
- Cálculo de productos bajo `punto_reorden`
- Cantidad sugerida de compra
- Notificación push + email
- `GET /api/reports/reorder`

### Fase 7.2 — Backup job 📋
- Exportación manual (`GET /api/admin/backup`)
- Backup periódico (Render Cron Job o `node-cron`)
- Almacenamiento en Render Disk

---

## FASE 8 — MULTI-ALMACÉN 🔜 POST-MVP

**Dependencias:** Fases 1-4 cerradas.

### Fase 8.1 — Transferencias 📋
- `POST /api/transfers`
- Movimientos paired
- UI de transferencias

### Fase 8.2 — Reportes por almacén 📋
- Filtro `warehouse_id` en todos los reportes
- Comparativa por almacén

---

## FASE 9 — MULTI-PRECIO Y MULTIMONEDA 🔜 POST-MVP

**Dependencias:** Fases 1-4 cerradas.

### Fase 9.1 — Listas de precios 📋
- Tabla `price_lists` + `product_prices`
- Múltiples listas por producto
- Selección de lista al vender

### Fase 9.2 — Descuentos por volumen 📋
- Reglas: `qty_min → descuento_%`
- Aplicación automática en venta

### Fase 9.3 — Tarifas diferenciadas por cliente 📋
- Lista de precios default por `customer`
- Override en venta

### Fase 9.4 — Consolidación multimoneda 📋
- `products.base_currency`
- `purchases.currency_code` + `exchange_rate`
- Reportes consolidados en VES

---

## FASE 10 — HARDENING Y QA FINAL 📋

**Dependencias:** Todas las fases activas cerradas.

### Fase 10.1 — Least privilege PostgreSQL 📋
- Crear `inventario_app` (SELECT/INSERT/UPDATE, sin DELETE/DROP/DDL)
- Crear `inventario_migrator` (admin, solo para migraciones)
- Cambiar `DATABASE_URL` de la app al `app_user`
- Documentar en `docs/FASE_10_HARDENING.md`

### Fase 10.2 — Test estático MVC 📋
- Script `tests/mvc.static.test.js` (ya creado en 5.1, 6 reglas activas)

### Fase 10.3 — Suite completa de tests 📋
- Cobertura fiscal (Fase 1.3.4)
- Cobertura PEPS (Fase 1.5.4)
- Cobertura concurrencia
- Cobertura MVC estático

### Fase 10.4 — Documentación final 📋
- `docs/CONTRATO_API.md`
- `docs/MODELO_DATOS.md`
- `docs/DIAGRAMA_MVC.md`
- `docs/DEPLOY.md`
- `docs/OPERACION.md`

### Fase 10.5 — QA final y checklist §17 📋
- Recorrido manual de todos los criterios §17
- Corrección de hallazgos
- Cierre formal

---

## Grafo de dependencias

```
Fase 0 (Fundaciones) ✅
    │
    ▼
Fase 1.1 → 1.6 (Backend MVP) ✅
    │
    ▼
🏁 MVP COMPLETO ✅ ALCANZADO
    │
    ▼
Fase 5.1 → 5.6 (Frontend PWA) ✅
    │
    ▼
🎯 FASE 5 COMPLETA ✅ ALCANZADA
    │
    ▼
Fase 4.0 (Dashboard SVG) ✅
    │
    ▼
🎯 DASHBOARD COMPLETO ✅ ALCANZADO
    │
    ▼
Fase 4.1 (Reportes JSON) ✅
    │
    ▼
🎯 REPORTES JSON COMPLETOS ✅ ALCANZADO
    │
    ├──────────────┬──────────────┬──────────────┐
    ▼              ▼              ▼              ▼
Fase 4.2       Fase 2         Fase 3         Fase 6
(PDF) PRÓXIMA  (Ops           (Conteos)      (PWA completa)
               extendidas)                    │
    │              │              │            ▼
    ▼              │              │         Fase 7 (Jobs)
Fase 4.3 (CSV)     │              │            │
    │              │              │            │
    └──────────────┴──────────────┴────────────┘
                   │
                   ▼
              Fase 8-9 (Post-MVP)
                   │
                   ▼
              Fase 10 (Hardening)
```

---

## Notas de flexibilidad

### Fases que se pueden adelantar
- **Fase 4.2 (PDF)** — PRÓXIMA. 4 reportes ya tienen datos JSON; falta el formato PDF.
- **Fase 10.2 (test estático MVC)** — ya corriendo (6 reglas activas).
- **Fase 10.1 (least privilege)** — puede correr al cerrar Fase 4 o al desplegar a producción.

### Fases que dependen de decisiones de negocio pendientes
- **Fase 8 (multi-almacén)**: cuando el negocio abra un segundo local.
- **Fase 9 (multi-precio/multimoneda)**: cuando definan las listas de precios.

### Fuera de roadmap (futuro lejano)
- **Integración Notion** — `purchase_metadata` está diseñado para mapear.
- **Lector de códigos de barras físico** — BarcodeDetector API desde móvil.
- **Sentry, UptimeRobot, GitHub Actions CI** — opcionales.

---

## Resumen de esfuerzo estimado

| Bloque | Sub-fases | Sesiones aprox. | Estado |
| ------ | --------- | --------------- | ------ |
| **MVP BACKEND** | 16 | 16 | ✅ COMPLETADO |
| **FASE 5 (Frontend PWA)** | 6 | 8 | ✅ COMPLETADO |
| **Fase 4.0 (Dashboard)** | 1 | 2 | ✅ COMPLETADO |
| **Fase 4.1 (Reportes JSON)** | 1 | 1-2 | ✅ COMPLETADO |
| **Fase 4.2 (PDF)** | 1 | 1-2 | 📋 PRÓXIMA |
| Fase 4.3 (CSV) | 1 | 0.5 | 📋 |
| Fase 2 (Ops extendidas) | 3 | 4 | 📋 |
| Fase 3 (Conteos) | 3 | 3 | 📋 |
| Fase 6 (PWA completa) | 4 | 5 | 📋 |
| Fase 7 (Jobs) | 2 | 2 | 📋 |
| Fase 8-9 (Post-MVP) | 6 | 6 | 📋 |
| Fase 10 (Hardening) | 5 | 5 | 📋 |
| **Total post-Reportes** | **26** | **~28 sesiones** | 📋 |

_"Sesión" = una interacción de contrato → código → verificación → snapshot._

---

## Convención para actualizar este documento

Al cerrar cada sub-fase:
1. Cambiar `📋` → `✅ CERRADA` en el encabezado.
2. Agregar sub-sección "**Entregado:**" con lista de archivos/endpoints/tests.
3. Agregar sub-sección "**Criterios de cierre:**" con los checks verificados.
4. Actualizar tabla "Estado actual del proyecto" al inicio.
5. Actualizar grafo de dependencias si cambió.

---

## 🏁 HITO ALCANZADO: MVP BACKEND COMPLETO

**Fecha:** 24/12/2026
**Tests:** 241 backend (116 unit + 125 integration) — todos pasando

---

## 🎯 HITO ALCANZADO: FRONTEND PWA COMPLETO

**Fecha:** 28/12/2026
**Tests:** 122 pass / 0 fail / 125 skipped
**MVC estático:** 6/6 pass

**Los 3 socios pueden operar el negocio 100% desde la PWA:**
- Login + guard
- Catálogo completo (products, presentations, suppliers, customers + lock optimista)
- Compras con blindaje fiscal en UI + PDF
- Ventas con PEPS + validación stock en vivo + margen visible
- Stock: listado + kardex + reorder
- Auditoría: listado + diff

---

## 🎯 HITO ALCANZADO: DASHBOARD COMPLETO

**Fecha:** 29/12/2026
**Tests:** 122 pass / 0 fail / 125 skipped
**MVC estático:** 6/6 pass

**El negocio es visible en tiempo real desde el dashboard:**
- 4 KPI cards: Ventas hoy, Ventas (rango), Margen (rango), Stock crítico
- 2 sparklines (Ventas + Margen) — SVG nativo
- 1 chart horizontal bar: productos sin movimiento con dinero inmovilizado
- Range selector 7d/30d/90d + refresh button
- Dark mode completo (toggle + persistencia + auto-detect) en TODAS las vistas
- SVG nativo — 0 librerías externas

---

## 🎯 HITO ALCANZADO: REPORTES JSON COMPLETOS

**Fecha:** 29/12/2026
**Tests:** 122 pass / 0 fail / 125 skipped
**MVC estático:** 6/6 pass

**Los 3 socios pueden analizar el negocio desde 4 reportes completos:**

- **Stock** — productos + categorías + totales + filtros (includeZero/includeInactive)
- **Kardex** — opening/closing balance + movimientos con running balance + filtros fecha
- **Compras** — summary + por proveedor + items con links al detalle + filtros (fechas, RIF)
- **Ventas** — summary + por día + por producto (con margen bruto) + items con links + filtros (fechas, cliente)

**Endpoints:**
- `GET /api/reports/stock` (con filtros includeZero/includeInactive)
- `GET /api/reports/kardex?product_id=N` (con filtros fecha_desde/hasta)
- `GET /api/reports/purchases` (con filtros fecha_desde/hasta/supplier_rif)
- `GET /api/reports/sales` (con filtros fecha_desde/hasta/customer_id)

**Frontend:** `#/reports` con 4 tabs + filtros + persistencia por query + dark mode + tablas densas + badges de margen + links al detalle.

**Datos verificados con QA:** 2 productos, 33 UND ($207 stock), 6 compras ($952), 6 ventas ($1100, margen 32.3%), obsequio con margen -$160 (29/12) y -$76 (Alcohol) visibles correctamente en rojo.

**Siguiente paso:** **Fase 4.2 — Reportes PDF** (4 PDFs: stock, kardex, purchases, sales) + botón "Descargar PDF" en cada tab de `#/reports`.

---

Fin del plan de fases.