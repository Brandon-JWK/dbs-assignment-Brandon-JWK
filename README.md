# DBS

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
    DATABASE_URL= postgresql://user:password@localhost:5432/database
    DATABASE_URL_MANUFACTURER = postgresql://postgres:Barney1234!@localhost:5432/database
    DB_CONNECTION_LIMIT=1
    PORT=3000
    ```

3. Update the .env content with your own database credentials.

4. Install dependencies by running `npm install`

5. Start the app by running `npm start`. Alternatively to use hot reload, start the app by running `npm run dev`.

6. You should see `App listening on port 3000`

8. (Optional) install the plugins recommended in `.vscode/extensions.json`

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

# Notes
If you want to run the backend you have to change the token bearer array so that it selects 0

All stored procedures and functions are exported as functions_&_stored_procedures.sql.

Admin login is required to access dashboard routes.

Review and comment validation is done at the database level using stored procedures.

# Project Structure
/project-root
│
├── controllers/           # Express controller files
├── models/                # DB model query functions
├── routes/                # Express routes
├── public/
│   ├── review/            # HTML & JS for review feature
│   ├── product/           # HTML & JS to show reviews & comments
│   └── dashboard/         # Admin dashboards
│
├── db/                    # SQL functions backup scripts
│
├── .env                   # Environment variables
├── package.json
└── README.md