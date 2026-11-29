# Metas de ahorro

**Versión:** `v1.0`
**Fecha:** 2026-11-29

---

## 1. Qué es

Metas con monto objetivo, por ejemplo «Carro, Q 50,000». Cada meta muestra cuánto cubre ya lo ahorrado y en cuánto tiempo se alcanzará al ritmo actual. Una meta no mueve dinero: solo lee los saldos de las cuentas vinculadas y el historial de ingresos y gastos.

## 2. Modelo

| Tabla | Guarda |
|---|---|
| `savings_goals` | `name`, `target_amount_cents`, `target_date` (opcional), `priority`, `status` (`ACTIVE` / `ACHIEVED` / `CANCELLED`), `cancelled_at`, `is_active` |
| `savings_goal_accounts` | (`goal_id`, `account_id`): las cuentas cuyo saldo cuenta para la meta |

Migración: `src/migrations/1796000001000-add-savings-goals.ts`. El avance y la proyección se calculan en cada lectura (`src/savings-goals/savings-goal-calc.ts`).

## 3. Cálculo

### 3.1 Reparto entre metas

- Participan solo las metas `ACTIVE`, en orden de `priority` (menor primero) y, en caso de empate, por fecha de creación.
- Cada cuenta aporta su saldo positivo. Las cuentas inactivas no cuentan.
- Cada meta toma de sus cuentas lo que quede disponible, hasta su objetivo. El resto queda para la siguiente, así que el mismo dinero nunca se cuenta dos veces.

### 3.2 Ritmo de ahorro

- `monthlyRateCents` es el neto mensual promedio (ingresos − gastos) de los **6 meses cerrados** anteriores al mes en curso, en la zona horaria del usuario.
- Sale de la misma consulta que `GET /api/transactions/analytics/trends`.
- Se divide entre los meses que tuvieron movimientos, no siempre entre 6, para que un usuario nuevo no quede con un ritmo artificialmente bajo.
- Las transferencias entre cuentas propias no cuentan.

### 3.3 Proyección

- La proyección también sigue la prioridad: el ahorro de cada mes cubre primero lo que les falta a las metas anteriores.
- `projectedMonths = ceil((lo que falta a esta meta + lo que falta a las metas anteriores) / ritmo)`.
- `projectedDate` = mes en curso + `projectedMonths`, en formato `YYYY-MM`.
- Si la meta ya está cubierta: 0 meses y `reachable: true`.
- Si el ritmo es 0 o negativo: `projectedMonths` y `projectedDate` valen `null`, y el front muestra «al ritmo actual no se alcanza».
- Si hay `targetDate`, `monthsAheadOrBehind` da los meses entre la fecha proyectada y la deseada: positivo es adelanto, negativo es retraso.

Ejemplo: cuenta de ahorro con Q 12,000 y ritmo de Q 2,500 al mes.

| Meta | Prioridad | Asignado | Avance | Falta (acumulado) | Proyección |
|---|---|---|---|---|---|
| Carro, Q 50,000 | 1 | Q 12,000 | 24 % | Q 38,000 | 16 meses |
| Consola, Q 5,000 | 2 | Q 0 | 0 % | Q 43,000 | 18 meses |

## 4. Estados

| Estado | Cómo se llega | Efecto |
|---|---|---|
| `ACTIVE` | al crear | participa en el reparto y la proyección |
| `ACHIEVED` | `POST …/achieve`, a mano | sale del reparto y se muestra al 100 % |
| `CANCELLED` | `POST …/cancel` | sale del reparto, guarda `cancelledAt` y se conserva en el historial |

- «Cumplida» se marca a mano. Si se calculara con el saldo, la meta volvería a activa en cuanto se gasta el dinero en la compra.
- Solo una meta `ACTIVE` puede cambiar de estado; si no, responde 400.
- `DELETE` hace un borrado lógico (`is_active = false`).

## 5. Endpoints

Todos requieren `Authorization: Bearer <token>`. Las metas y las cuentas de otro usuario responden 404.

| Método y ruta | Uso |
|---|---|
| `GET /api/savings-goals` | Lista ordenada por prioridad, sin paginación. Filtro opcional: `status`. |
| `POST /api/savings-goals` | Alta → 201. `accountIds` es obligatorio (al menos una cuenta). `priority` va al final por defecto. |
| `GET /api/savings-goals/:goalId` | Detalle |
| `PUT /api/savings-goals/:goalId` | Edición parcial: nombre, objetivo, fecha, prioridad y cuentas |
| `DELETE /api/savings-goals/:goalId` | Borrado lógico → 204 |
| `POST /api/savings-goals/:goalId/achieve` | Marcar como cumplida → 200 |
| `POST /api/savings-goals/:goalId/cancel` | Cancelar → 200 |

Campos calculados de cada meta: `allocatedCents`, `progressPercent`, `reachable`, `monthlyRateCents`, `projectedMonths`, `projectedDate` y `monthsAheadOrBehind`.

```bash
curl -X POST "$API/api/savings-goals" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Carro","targetAmountCents":5000000,"priority":1,"accountIds":["<id de la cuenta de ahorro>"]}'
# 201 → allocatedCents 1200000, progressPercent 24, projectedMonths 16
```

## 6. Fuera de alcance (v1)

- Aportes manuales por meta.
- Recordatorios.
- Metas compartidas entre usuarios.
- Reactivar una meta cumplida o cancelada.

---

## Changelog

| Versión | Fecha | Cambio |
|---|---|---|
| `v1.0` | 2026-11-29 | Versión inicial |
