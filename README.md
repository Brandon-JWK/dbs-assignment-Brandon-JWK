# E-Commerce & Inventory Management

This is a portfolio revamp of the Database Systems school project. The first update clarifies which items were ordered and which stayed in the cart. See the [checkout review](docs/CHECKOUT.md) to start a disposable PostgreSQL database and try the fictional demos.

[Preserved school snapshot](original/README.md) · [Original checkout](original/evidence/checkout-original-1440.png) · [Revamped checkout](docs/evidence/checkout-summary-1440.png) · [Mobile partial order](docs/evidence/checkout-partial-390.png)

This web application simulates an online shopping platform with the following core features:
- Product browsing
- Member registration and login
- Sale order creation and management
- Review and comment system
- Administrator dashboard for data analytics

## Setup

1. Clone this repository

2. Create a .env file with the following content

    ```
    DB_USER=
    DB_PASSWORD=
    DB_HOST=
    DB_DATABASE=
    DATABASE_URL=postgresql://user:password@localhost:5432/database
    DATABASE_URL_MANUFACTURER=postgresql://user:password@localhost:5432/database
    DB_CONNECTION_LIMIT=1
    PORT=3000
    JWT_SECRET_KEY=
    JWT_EXPIRES_IN=1d
    JWT_ALGORITHM=HS256

    ```

3. Update the .env content with your own database credentials.

4. Install dependencies by running `npm install`

5. Start the app by running `npm start`. Alternatively to use hot reload, start the app by running `npm run dev`.

6. You should see `App listening on port 3000`

7. (Optional) install the plugins recommended in `.vscode/extensions.json`

## Instructions

Open the page, `http://localhost:3000`, replace the port number accordingly if you app is not listening to port 3000

## Features Implemented

# Review Management
Members can create, update, delete, and view their own reviews.

One review allowed per product per member.

Validation ensures only members with a COMPLETED order can review.

Stored Functions:

create_review

update_review

delete_review

get_reviews

Routes:

/review/create/

/review/retrieve/all/

/review/update/

/review/delete/

# Comment Management (with Nested Replies)
Members can comment on reviews by other members.

Support for nested comments via parent_comment_id.

Members can delete only their own comments.

Stored Functions:

create_comment

get_comments

delete_comment

Routes:

Comments are displayed under /product/retrieve/:id alongside each review.

# Admin Dashboard
A protected area accessible only to users with the ADMIN role. Provides summarized insights from multiple tables.

Implemented Dashboards:

1. Sales Order Summary
Aggregates data across member, sale_order, sale_order_item, and product.

Supports filtering by gender, age group, product type, and date range.

Sort options: recent orders, top spending, quantity ordered, etc.

Stored Function:

get_sale_order_summary

Route:

/dashboard/salesOrderSummary

2. Age Group Spending
Displays total spending grouped by age brackets.

Route:

/dashboard/ageGroupSpending
(mapped to membersController.retrieveAgeGroupSpending)

3. Top Selling Products
Lists products with the highest total quantity sold.

Route:

/dashboard/topSellingProducts
(mapped to membersController.retrieveTopSellingProducts)

# Cart Management

Members can add products to their cart, update quantities, remove items, and view their cart summary.

Models:

cartsModel.js — retrieveAll, retrieveById, create, update, remove

Routes:

/carts/:memberId — Retrieve all cart items for a member.

/carts/:memberId/summary — Retrieve cart summary (total quantity and price).

/carts/create — Add a new item to the cart.

/carts/update/:itemId — Update quantity for a cart item.

/carts/delete/:itemId — Remove a cart item.

# Checkout

Processes the member’s cart into an order if items have sufficient stock and applies active discounts.

Models:

checkoutModel.js — fetchCheckoutSummary, placeOrder

Routes:

/checkout/:memberId — Retrieve checkout summary for a member.

/checkout/place — Place an order from the member’s active cart.

# Transaction Management

Ensures atomic order creation and stock updates using a stored procedure to handle partial or full order processing.

Stored Procedure:

place_orders(memberId) — Processes available items, deducts stock, creates orders, and leaves unprocessed items in the cart.

Models:

ordersModel.js — Calls place_orders_wrapper.

Routes:

/orders/place — Executes the stored procedure to create an order for the current member.

# Notes
If you want to run the backend you have to change the token bearer array so that it selects 0

All stored procedures and functions are exported as functions_&_stored_procedures.sql.

Admin login is required to access dashboard routes.

Review and comment validation is done at the database level using stored procedures.

# Project Structure
/project-root
│
├── controllers/      # Express controller files
│  ├── cartsController.js     # Handles cart-related requests (CRUD & summary)
│  ├── checkoutController.js   # Handles checkout-related requests and validations
│  ├── ordersController.js    # Handles order placement via stored procedures
│  ├── reviewsController.js    # Handles creating, updating, deleting, and retrieving reviews
│  ├── commentsController.js   # Handles nested comment creation, retrieval, and deletion
│  ├── membersController.js    # Handles member management and dashboard analytics
│  └── … (other supporting controllers)
│
├── models/         # DB model query functions
│  ├── cartsModel.js       # ORM queries for cart items and summary
│  ├── checkoutModel.js     # ORM queries for checkout summary and order placement
│  ├── ordersModel.js      # Calls stored procedure for transaction handling
│  ├── reviewsModel.js     # ORM queries for review management
│  ├── commentsModel.js    # ORM queries for nested comment management
│  ├── membersModel.js     # ORM queries for member data and analytics
│  └── … (other feature models)
│
├── routes/         # Express routes
│  ├── carts.js        # Cart routes (CRUD & summary)
│  ├── checkout.js      # Checkout routes
│  ├── orders.js       # Order placement routes
│  ├── review.js       # Review routes
│  ├── comment.js      # Comment routes
│  ├── dashboard.js     # Admin dashboard routes
│  └── … (other feature routes)
│
├── public/
│  ├── cart/         # HTML & JS for cart feature
│  ├── checkout/      # HTML & JS for checkout feature
│  ├── review/       # HTML & JS for review feature
│  ├── product/      # HTML & JS to show reviews & nested comments
│  ├── dashboard/     # Admin dashboards for analytics
│  └── … (other frontend assets)
│
│  ├── functions_&_stored_procedures.sql
│
├── .env           # Environment variables
├── package.json
└── README.md
