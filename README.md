# 📦 Product Inventory Portal (Full-Stack Cursor-Based Pagination)

A premium, high-performance web application designed to demonstrate efficient **cursor-based pagination** over a large dataset of **200,000 products** generated dynamically. Built using a modern React frontend and a Node.js/Express backend powered by Prisma ORM and PostgreSQL. 

> [!NOTE]
> GitHub Copilot was used to build the basic, well-structured frontend of the products, followed by custom, additional modifications to meet the requirements of the final project.

---

## 🚀 Key Features

*   **High-Volume Data Handling:** Serves a database of 200,000 product records smoothly.
*   **Cursor-Based Pagination:** Uses a compound cursor (`createdAt` + `id`) to ensure consistent, skip-free, and duplicate-free page results, even under active database changes.
*   **Dynamic Client-Side Cursor Stack:** Remembers cursor navigation state to provide intuitive pagination controls mapping page numbers (e.g., `1`, `2`, `3`) over a cursor-based API.
*   **Live Category Filtering:** Allows quick, indexed filtering across 10 distinct categories.
*   **Premium Visual Experience:** Custom, modern styling with skeleton loaders, responsive table layouts, HSL tailored gradients, dark accents, and active states.
*   **Batch Seeding Script:** Optimized database insertion script using Prisma's `createMany` API.

---

## 🛠️ Technology Stack

### Backend
*   **Runtime & Server:** Node.js, Express (ES Modules)
*   **Database ORM:** [Prisma ORM](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/backend/prisma/schema.prisma)
*   **Database:** PostgreSQL (Optimized with Neon Postgres Serverless)
*   **Loader:** `tsx` (TypeScript Execute)

### Frontend
*   **Library:** React 19
*   **Build Tool:** Vite 8
*   **Styles:** Vanilla CSS with HSL variables, fluid layouts, and keyframe micro-animations.

---

## 📂 Directory Structure

```text
codevector-assignment/
├── backend/
│   ├── generated/            # Automatically generated Prisma Client files
│   ├── lib/
│   │   └── prisma.ts        # Prisma client instantiation with postgres pg-adapter
│   ├── prisma/
│   │   ├── migrations/       # Database migration tracking folder
│   │   └── schema.prisma     # Prisma Database schemas and indexes
│   ├── routes/
│   │   └── products.js       # Product API routes with cursor encoding & decoding
│   ├── .env                  # Backend database credentials and port variables
│   ├── index.js              # Server entry point, serving backend API and static UI assets
│   ├── script.ts             # Data generation script to seed 200,000 products
│   ├── tsconfig.json         # TypeScript configuration for script compilation
│   └── package.json          # Backend dependencies and build scripts
├── frontend/
│   ├── src/
│   │   ├── assets/           # UI media assets
│   │   ├── App.css           # App layout, responsive grid tables, skeleton loader styles
│   │   ├── App.jsx           # Main React pagination state logic & components
│   │   ├── index.css         # Global design system tokens, typography, HSL colors, reset rules
│   │   └── main.jsx          # React app DOM mount utility
│   ├── vite.config.js        # Vite configurations (dev server proxy to backend:4000)
│   └── package.json          # Frontend packages and Vite dev dependencies
├── package.json              # Workspace script automation (post-install, root build commands)
└── README.md                 # Project documentation (this file)
```

---

## 📊 Database Design & Indexes

The database uses PostgreSQL. Below is the `Product` schema modeled in [schema.prisma](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/backend/prisma/schema.prisma):

```prisma
model Product {
  id          BigInt   @id @default(autoincrement())
  name        String
  category    String
  price       Float
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  @@index([createdAt, id])
  @@index([category, createdAt, id])
  @@map("products")
}
```

### Why these indexes matter?
*   **`@@index([createdAt, id])`**: Optimizes general cursor-based queries ordered by `createdAt DESC, id DESC`. By indexing the columns in the exact sort order, the database avoids expensive sorting phases (`Filesort`) and resolves page pagination queries in sub-milliseconds.
*   **`@@index([category, createdAt, id])`**: Speeds up category-specific filtering, ensuring that filtering by a specific product category maintains the same fast cursor-pagination speed.

---

## 🔄 Cursor-Based Pagination Logic

### 1. The Challenge with Offset Pagination (`LIMIT ... OFFSET ...`)
Traditional offset pagination skips rows using `OFFSET`. At high scale (e.g., page 3000 out of 200,000 items), the database must scan all preceding rows and discard them, resulting in drastic performance degradation. Additionally, if products are inserted or deleted while a user is paginating, items will drift, causing duplicates or skipped rows on the client.

### 2. The Solution: Cursor Pagination
Cursor pagination passes a reference pointer (`cursor`) of the last loaded item. The query grabs items strictly "before" this point, resolving instantly.

In [products.js](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/backend/routes/products.js), the cursor is base64-encoded to keep the API clean:

```javascript
// Encode: Convert properties of last item to Base64 JSON
function encodeCursor(item) {
  return Buffer.from(
    JSON.stringify({ c: item.createdAt, i: item.id.toString() })
  ).toString('base64');
}

// Decode: Restore values to original types (DateTime and BigInt)
function decodeCursor(raw) {
  if (!raw) return null;
  try {
    const { c, i } = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
    if (!c || i == null) return null;
    return { createdAt: new Date(c), id: BigInt(i) };
  } catch {
    return null;
  }
}
```

When fetching the query, Prisma retrieves the items using strict bounds comparison:
```javascript
const where = {
  ...(category ? { category } : {}),
  ...(cursor
    ? {
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    }
    : {}),
};
```

### 3. Stateful Client-Side Navigation Stack
Because cursor-based APIs do not support random offsets, we cannot mathematically calculate the cursor for arbitrary pages (e.g., jump from Page 1 to Page 5, or navigate back to Page 2) without knowing the boundary items.

To solve this, the React client in [App.jsx](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/frontend/src/App.jsx) maps page indices to database cursors dynamically using a stateful stack (referenced inside a `useRef` array):
*   **Initialization**: `cursorStack.current = [null]` (Page 1 has no previous cursor, so it starts at `null`).
*   **Recording Cursors**: When page `index` successfully loads, if the backend returns `hasMore: true` and the stack length equals `index + 1` (meaning we haven't cached the next page's cursor yet), the client pushes the returned `nextCursor` into the stack:
    ```javascript
    if (data.hasMore && cursorStack.current.length === index + 1) {
      cursorStack.current.push(data.nextCursor);
    }
    ```
*   **Page Jumping**: To render page `N` (0-indexed), the client retrieves the cursor at `cursorStack.current[N]`.
*   **Resetting on Filter**: When the user changes the filter category, the pagination state resets back to Page 1, purging the navigation history stack back to `[null]`.

---


## ⚙️ Getting Started & Setup

### 1. Prerequisites
*   Node.js (v18 or higher recommended)
*   A running PostgreSQL database instance (or a Neon.tech URL)

### 2. Installation
From the root directory, run:
```bash
npm install
```
*This command triggers a `postinstall` hook that automatically runs `npm install` inside both the `/backend` and `/frontend` folders.*

### 3. Environment Configuration
Create a `.env` file in the `backend/` directory:
```env
DATABASE_URL="postgresql://<username>:<password>@<host>/<dbname>?sslmode=require"
PORT=4000
NODE_ENV="production"
```
*(By default, the project is configured with a Neon Postgres Serverless connection string in `backend/.env`).*

### 4. Database Setup & Prisma Client Generation
To apply migrations and generate the Prisma Client, run:
```bash
npm run build:backend
```
This builds and generates the custom Prisma Client inside [backend/generated/prisma](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/backend/generated/prisma).

### 5. Seeding Product Data (200,000 Products)
To populate your Postgres DB with 200,000 random products, run the optimized seeding script:
```bash
npx tsx backend/script.ts
```
*This script runs batches of `10,000` inserts using `prisma.product.createMany` until `200,000` rows are successfully populated.*

---

## 🏃 Running the Application

### Option A: Development Mode (Hot Reloading)
Open two terminal windows:

1.  **Start the Backend API Server (Port 4000):**
    ```bash
    npm run dev:backend
    ```
2.  **Start the Frontend UI Dev Server (Port 3000):**
    ```bash
    cd frontend && npm run dev
    ```
    Open `http://localhost:3000` in your browser. Any requests sent to `/api` will be proxied automatically to the API server running on port 4000.

### Option B: Production Mode (Single Port serving Frontend + Backend)
To build the React assets and run the Express app to serve everything from port `4000`, run:
```bash
npm run start:prod
```
Once completed, open `http://localhost:4000` in your web browser.

---

## 🌐 API Reference

### 1. Fetch Products
Returns list of paginated products ordered by `createdAt DESC, id DESC`.

*   **Endpoint:** `GET /api/products`
*   **Query Parameters:**
    *   `limit` *(optional, default: 50)*: Number of items to retrieve.
    *   `category` *(optional)*: Filter products by category name.
    *   `cursor` *(optional)*: Base64 string cursor returned by the previous page load.
*   **Response Body (`200 OK`):**
    ```json
    {
      "items": [
        {
          "id": "200000",
          "name": "mQvqEagRjI",
          "category": "Electronics",
          "price": 12500.5,
          "createdAt": "2026-06-23T14:15:30.000Z",
          "updatedAt": "2026-06-23T14:15:30.000Z"
        }
      ],
      "nextCursor": "eyJjIjoiMjAyNi0wNi0yM1QxNDoxNTozMC4wMDBaIiwiaSI6IjIwMDAwMCJ9",
      "hasMore": true
    }
    ```

### 2. Fetch Categories
Returns all unique product categories available in the database.

*   **Endpoint:** `GET /api/categories`
*   **Response Body (`200 OK`):**
    ```json
    ["Electronics", "Clothing", "Books", "Toys", "Sports", "Cosmetics", "Food", "Pets", "Kitchen", "Other"]
    ```

---

## 💡 Troubleshooting & Notes

*   **TypeScript Deprecations Warning:** If you encounter compiler deprecation alerts during database script operations (due to newer TypeScript versions), they can be silenced by configuring `ignoreDeprecations` to `"6.0"` inside TypeScript settings or configuring compilation flags in development modules.
*   **BigInt Serialization in JSON:** JavaScript's `JSON.stringify()` cannot natively serialize BigInt data (which is the database type for the auto-incrementing primary key ID). To resolve this, the backend API map-serializes product IDs by calling `.toString()` on the BigInt identifier before responding to the client in [products.js](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/backend/routes/products.js).
*   **CORS Block during Development:** Running the React client on port 3000 and the Express API on port 4000 can trigger Cross-Origin Resource Sharing (CORS) security issues. This was resolved by installing `cors` middleware in [index.js](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/backend/index.js) and adding a proxy rule in [vite.config.js](file:///c:/Users/Vibhor/Vibhor%20Tanwar/Worok/WDD/codevector-assignment/frontend/vite.config.js) to route all `/api` traffic transparently.
*   **Neon Serverless SSL Connection Issues:** Connection timeouts or SSL errors can occur when connecting to Neon.tech serverless PostgreSQL instances. Appending query parameters like `?sslmode=require&uselibpqcompat=true` to the `DATABASE_URL` in the backend's `.env` configuration resolves these connection binding errors.

