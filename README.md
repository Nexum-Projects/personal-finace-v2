<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

# Personal Finance Backend v2

API REST en [NestJS](https://nestjs.com/) para finanzas personales: cuentas, categorías, transacciones, transferencias, préstamos entre personas, metas de ahorro, periodos y presupuestos mensuales con plantilla, autenticación JWT y documentación OpenAPI.

## Requisitos

- Node.js y Yarn
- PostgreSQL (según tu `data-source` / variables de entorno)

## Instalación

```bash
yarn install
```

Configura las variables de entorno (por ejemplo `.env.local`) según tu entorno.

## Ejecutar el proyecto

```bash
# desarrollo con recarga
yarn start:dev

# producción (tras build)
yarn build
yarn start:prod
```

Por defecto la aplicación escucha en el **puerto 8080** (ver `src/main.ts`).

## Documentación Swagger (OpenAPI)

Con el servidor en marcha, abre en el navegador:

**http://localhost:8080/docs**

- Ahí verás todos los esquemas, parámetros de consulta y cuerpos de las peticiones.
- Los endpoints bajo `/api/*` que requieren sesión usan **Bearer JWT**. En Swagger usa el botón **Authorize**, el esquema `bearerAuth`, y pega el token que obtienes en `POST /api/auth/login` (cabecera `Authorization: Bearer <token>` fuera de Swagger).

## Endpoints actuales

Prefijo base: rutas bajo `/api/...` salvo el health check en `/`.

### Health

| Método | Ruta |
|--------|------|
| `GET` | `/` |

### Auth

| Método | Ruta | Notas |
|--------|------|--------|
| `POST` | `/api/auth/register` | |
| `POST` | `/api/auth/login` | |
| `POST` | `/api/auth/password-reset` | |
| `POST` | `/api/auth/password-reset/confirm` | |
| `POST` | `/api/auth/confirm-email` | |
| `POST` | `/api/auth/confirm-email/request` | |
| `POST` | `/api/auth/change-password` | JWT |

### Users (JWT)

| Método | Ruta |
|--------|------|
| `GET` | `/api/users` |
| `GET` | `/api/users/by-email/:email` |
| `GET` | `/api/users/:userId` |
| `PUT` | `/api/users` |

### Accounts (JWT)

| Método | Ruta |
|--------|------|
| `POST` | `/api/accounts` |
| `GET` | `/api/accounts/analytics/balance-breakdown` |
| `GET` | `/api/accounts` |
| `GET` | `/api/accounts/:accountId` |
| `PUT` | `/api/accounts/:accountId` |
| `DELETE` | `/api/accounts/:accountId` |

### Categories (JWT)

| Método | Ruta |
|--------|------|
| `POST` | `/api/categories` |
| `GET` | `/api/categories` |
| `GET` | `/api/categories/:categoryId` |
| `PUT` | `/api/categories/:categoryId` |
| `DELETE` | `/api/categories/:categoryId` |

### Transactions (JWT)

| Método | Ruta |
|--------|------|
| `POST` | `/api/transactions` |
| `GET` | `/api/transactions/analytics/summary` |
| `GET` | `/api/transactions/analytics/categories/expenses` |
| `GET` | `/api/transactions/analytics/categories/income` |
| `GET` | `/api/transactions/analytics/trends` |
| `GET` | `/api/transactions` |
| `GET` | `/api/transactions/:transactionId` |
| `PUT` | `/api/transactions/:transactionId` |
| `DELETE` | `/api/transactions/:transactionId` |

### Transfers (JWT)

| Método | Ruta |
|--------|------|
| `POST` | `/api/transfers` |
| `GET` | `/api/transfers` |
| `GET` | `/api/transfers/:transferId` |
| `PUT` | `/api/transfers/:transferId` |
| `DELETE` | `/api/transfers/:transferId` |

### Loans (JWT)

Préstamos entre personas con abonos, interés opcional y movimiento opcional del saldo. Detalle en [`docs/loans.md`](docs/loans.md).

| Método | Ruta |
|--------|------|
| `POST` | `/api/loans` |
| `GET` | `/api/loans` |
| `GET` | `/api/loans/:loanId` |
| `PUT` | `/api/loans/:loanId` |
| `DELETE` | `/api/loans/:loanId` |
| `POST` | `/api/loans/:loanId/payments` |
| `PUT` | `/api/loans/:loanId/payments/:paymentId` |
| `DELETE` | `/api/loans/:loanId/payments/:paymentId` |

### Savings goals (JWT)

Metas de ahorro con reparto por prioridad y proyección. Detalle en [`docs/savings-goals.md`](docs/savings-goals.md).

| Método | Ruta |
|--------|------|
| `POST` | `/api/savings-goals` |
| `GET` | `/api/savings-goals` |
| `GET` | `/api/savings-goals/:goalId` |
| `PUT` | `/api/savings-goals/:goalId` |
| `DELETE` | `/api/savings-goals/:goalId` |
| `POST` | `/api/savings-goals/:goalId/achieve` |
| `POST` | `/api/savings-goals/:goalId/cancel` |

### Budget template (JWT)

Plantilla de presupuesto mensual: crea el periodo del mes con sus presupuestos al primer uso del mes. Detalle en [`docs/budget-templates.md`](docs/budget-templates.md).

| Método | Ruta |
|--------|------|
| `GET` | `/api/budget-template` |
| `PUT` | `/api/budget-template` |
| `DELETE` | `/api/budget-template` |
| `POST` | `/api/budget-template/from-period/:monthlyPeriodId` |

### Monthly periods (JWT)

| Método | Ruta |
|--------|------|
| `POST` | `/api/monthly-periods` |
| `GET` | `/api/monthly-periods/analytics` |
| `GET` | `/api/monthly-periods` |
| `GET` | `/api/monthly-periods/:monthlyPeriodId` |
| `PUT` | `/api/monthly-periods/:monthlyPeriodId` |
| `DELETE` | `/api/monthly-periods/:monthlyPeriodId` |
| `PATCH` | `/api/monthly-periods/:monthlyPeriodId/reactivate` |

### Monthly budgets (JWT)

| Método | Ruta |
|--------|------|
| `POST` | `/api/monthly-budgets` |
| `GET` | `/api/monthly-budgets/analytics/monthly-period/:monthlyPeriodId` |
| `GET` | `/api/monthly-budgets` |
| `GET` | `/api/monthly-budgets/:monthlyBudgetId` |
| `PUT` | `/api/monthly-budgets/:monthlyBudgetId` |
| `DELETE` | `/api/monthly-budgets/:monthlyBudgetId` |
| `PATCH` | `/api/monthly-budgets/:monthlyBudgetId/reactivate` |

## Tests

```bash
yarn test
yarn test:e2e
yarn test:cov
```

## Lint y formato

```bash
yarn lint
yarn format
```

## Migraciones TypeORM

```bash
yarn migration:run
yarn migration:revert
yarn migration:generate
```

## Licencia

Privado / sin licencia pública explícita en este repositorio (ajusta según corresponda).
