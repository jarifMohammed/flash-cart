# FlashCart – Manage Flash Sales

FlashCart is a backend system designed for **limited edition product drops**. It handles **high traffic**, **real time inventory** and **safe checkout** using Redis.

The project demonstrates real world backend concepts such as:

- Redis caching
- MongoDB persistence
- JWT authentication
- Role based access (Admin/User)
- Dockerized microservices

![Node.js](https://img.shields.io/badge/node.js-green)
![TypeScript](https://img.shields.io/badge/typescript-blue)
![MongoDB](https://img.shields.io/badge/mongodb-darkgreen)
![Redis](https://img.shields.io/badge/redis-red)
![Docker](https://img.shields.io/badge/docker-blue)
[![CI](https://github.com/jarifMohammed/flash-cart/actions/workflows/ci.yml/badge.svg)](https://github.com/jarifMohammed/flash-cart/actions/workflows/ci.yml)

![Flash-cart-image](./images/flash-cart.png)

## Tech Stack

- **Node.js**
- **Express.js**
- **TypeScript**
- **MongoDB**
- **Redis**
- **JWT Authentication**
- **Docker & Docker Compose**

## Project Structure

```
flash-cart/
├── src/
│   ├── controllers/
│   ├── routes/
│   ├── models/
│   ├── middlewares/
│   ├── config/
│   ├── types/
│   ├── app.ts
│   └── server.ts
├── docker-compose.yml
├── Dockerfile
├── tsconfig.json
├── package.json
└── README.md
```

## Installation & Local Usage

### 1. Clone the repository

```bash
git clone https://github.com/km-saifullah/flash-cart.git
cd flash-cart
```

### 2. Install dependencies

```bash
npm install
```

### 3. Setup environment variables

Create a `.env` file:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/flashcart
REDIS_URL=redis://localhost:6379
JWT_SECRET=flashcart_secret
```

### 4. Start MongoDB & Redis

```bash
# MongoDB
mongod

# Redis
redis-server
```

### 5. Run the project

```bash
npm run dev
```

API runs at:

```
http://localhost:5000
```

## Docker Setup

### Run entire stack

```bash
docker-compose up --build
```

Services:

- API → Node.js
- MongoDB → Database
- Redis → Cache & inventory

## API Endpoints Overview

### 1. Authentication

| Method | Endpoint            | Description       |
| ------ | ------------------- | ----------------- |
| POST   | /api/v1/auth/signup | Register new user |
| POST   | /api/v1/auth/login  | Login User        |

### 2. Products (MongoDB + Redis Cache)

| Method | Endpoint                  | Description                     |
| ------ | ------------------------- | ------------------------------- |
| GET    | /api/v1/products          | Get all products                |
| GET    | /api/v1/products/:id      | Get product by ID (Redis first) |
| POST   | /api/v1/products          | **Admin only:** create product  |
| GET    | /api/v1/products/trending | Top 3 most viewed products      |

### 3. Flash Sale (Redis)

| Method | Endpoint                  | Description                    |
| ------ | ------------------------- | ------------------------------ |
| POST   | /api/v1/sales/start/:id   | Push stock from Mongo to Redis |
| GET    | /api/v1/sales/stock/:id   | Get real time stock            |
| POST   | /api/v1/sales/reserve/:id | Reserve stock using Redis      |

### 4. Orders

| Method | Endpoint           | Description                    |
| ------ | ------------------ | ------------------------------ |
| POST   | /api/v1/orders     | Create order after reservation |
| GET    | /api/v1/orders     | View user orders               |
| DELETE | /api/v1/orders/:id | Cancel order & restore stock   |

## How the APIs Work

- Admin creates product → stored in MongoDB

- Admin starts sale → stock pushed to Redis

- Users reserve stock

- Successful reservation → order saved in MongoDB

- Cancel order → Redis stock increment + Mongo update

- Product views tracked → Redis Sorted Set

## Security & Reliability Features

- JWT authentication and role‑based authorization
- Atomic Redis Lua script (`EVAL`) for stock reservation (eliminates negative-stock race conditions and crash leaks between `DECR`/`INCR`)
- Order cancellation ownership check and double-cancel guard before restoring inventory
- Cache-penetration guard returning `404` without caching missing products
- Duplicate registration short-circuit and password hash redaction from API responses
- Lazy Redis connection with error handler to keep startup deterministic and unit tests isolated

## Testing & CI

Tests run on Node's built-in `node:test` runner with zero extra test dependencies. GitHub Actions (`.github/workflows/ci.yml`) executes typecheck, production build, and the full test suite on every push and pull request.

```bash
npm run typecheck
npm run build
npm test
```

## Demo & Walkthrough

> **Walkthrough Video:** _Add your 60-second Loom / YouTube walkthrough URL here once recorded._

### Quick API Walkthrough

```bash
# 1. Health check
curl http://localhost:8000/

# 2. Register & authenticate
curl -X POST http://localhost:8000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"buyer@example.com","password":"password123"}'

# 3. Check real-time stock & reserve atomically (requires Bearer token)
curl http://localhost:8000/api/v1/sales/stock/<productId>
curl -X POST http://localhost:8000/api/v1/sales/reserve/<productId> \
  -H "Authorization: Bearer <token>"
```



## License

This project is licensed under the **[MIT License](./LICENSE)**

## Conclusion

FlashCart demonstrates how to design a **scalable, production ready backend** capable of handling flash sales with **high concurrency**, **real time inventory** and **safe checkout**.

Happy Coding!
