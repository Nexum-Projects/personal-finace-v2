# Plantillas de presupuesto mensual

**Versión:** `v1.0`
**Fecha:** 2026-11-29

---

## 1. Qué es

La lista de categorías de gasto con su monto presupuestado, más un ahorro inicial opcional. Con plantilla, el periodo de cada mes se crea solo, con un presupuesto por línea, la primera vez que el usuario entra en ese mes. Issue #9, opción A.

## 2. Modelo

| Tabla | Guarda |
|---|---|
| `budget_templates` | `user_id` (único: una plantilla por usuario), `initial_saving_cents` (opcional, ≥ 0) |
| `budget_template_items` | `template_id` (se borra con la plantilla), `category_id`, `budgeted_cents` (> 0), único por (`template_id`, `category_id`) |

Migración: `src/migrations/1796000002000-add-budget-templates.ts`. No hay `is_active`: borrar la plantilla la elimina y apaga la creación automática.

## 3. Creación del periodo

- Se intenta en `GET /api/monthly-periods` y en `GET /api/monthly-periods/analytics`, las llamadas de la página de periodos y del Inicio.
- El mes en curso sale de la zona horaria del usuario (`todayIn`).
- Solo se crea si el mes **no tiene periodo, ni siquiera desactivado**, y la plantilla tiene al menos una línea usable. Así, un mes borrado no reaparece.
- Las líneas cuya categoría está inactiva o no es de gasto se omiten.
- El ahorro inicial del periodo es el de la plantilla, o 0 si no tiene.
- Va en una transacción: el periodo se inserta con `ON CONFLICT DO NOTHING` sobre `uk_monthly_period_user_year_month`, y solo la petición que lo insertó crea los presupuestos. Varias peticiones simultáneas dejan un único periodo.
- Si falla, se registra en el log y el listado responde igual.
- Solo el mes en curso: los meses sin visitas no se rellenan hacia atrás.

## 4. Endpoints

Todos requieren `Authorization: Bearer <token>` y actúan sobre la plantilla del usuario autenticado.

| Método y ruta | Uso |
|---|---|
| `GET /api/budget-template` | Plantilla con sus líneas, ordenadas por categoría. Cada línea trae `category` con `isActive` y `categoryType`. 404 si no hay plantilla. |
| `PUT /api/budget-template` | Crea o reemplaza la plantilla entera → 200. Al menos una línea; categorías de gasto activas del usuario (404 si no existe, 400 si es de ingreso o se repite). |
| `POST /api/budget-template/from-period/:monthlyPeriodId` | «Guardar como plantilla»: reemplaza la plantilla con los presupuestos activos del periodo y su ahorro inicial → 200. 400 si el periodo no tiene presupuestos usables. |
| `DELETE /api/budget-template` | Elimina la plantilla → 204, o 404 si no hay. |

Cambiar la plantilla no modifica los periodos que ya existen.

```bash
curl -X PUT "$API/api/budget-template" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"initialSavingCents":50000,"items":[{"categoryId":"<id de Comida>","budgetedCents":200000}]}'
```

## 5. Fuera de alcance (v1)

- Varias plantillas por usuario o según el mes.
- Aplicar la plantilla a un periodo creado a mano.
- Tarea programada el día 1 (opción B del issue): se puede añadir sin cambiar el modelo.
- Avisar de que se creó el periodo.

---

## Changelog

| Versión | Fecha | Cambio |
|---|---|---|
| `v1.0` | 2026-11-29 | Versión inicial |
