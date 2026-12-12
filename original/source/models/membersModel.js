const { query } = require('../database');

module.exports.isAdmin = function isAdmin(memberId) {
    const sql = `SELECT * FROM member m JOIN member_role r ON m.role=r.id WHERE m.id = $1 AND role = 2`;
    return query(sql, [memberId])
        .then(function (result) {
            const rows = result.rows;
            console.log(rows, rows.length);
            if (rows.length == 1)
                return true;
            return false;
        })
        .catch(function (error) {
            throw error;
        });
};

module.exports.retrieveByUsername = function retrieveByUsername(username) {
    const sql = 'SELECT * FROM member WHERE username = $1';
    return query(sql, [username]).then(function (result) {
        const rows = result.rows;
        return rows[0];
    });
};


// Retrieves sales order summary with optional filters.
// Calls Postgres function `get_sale_order_summary(gender, product_type, age_group, start_date, end_date, sort_by)`.
module.exports.retrieveSalesOrderSummary = function retrieveSalesOrderSummary({
    gender = null,
    productType = null,
    ageGroup = null,
    startDate = null,
    endDate = null,
    sortBy = null
}) {
    // Validate gender (must be 'M', 'F', or null)
    const allowedGenders = ['M', 'F', null];
    if (!allowedGenders.includes(gender)) throw new Error("Invalid gender");

    // Validate startDate format if provided
    if (startDate && isNaN(Date.parse(startDate))) throw new Error("Invalid startDate format");

    // Validate endDate format if provided
    if (endDate && isNaN(Date.parse(endDate))) throw new Error("Invalid endDate format");

    const sql = `SELECT * FROM get_sale_order_summary($1, $2, $3, $4, $5, $6)`;
    const values = [gender, productType, ageGroup, startDate, endDate, sortBy];

    return query(sql, values).then(result => result.rows);
};

// Retrieves age group spending data based on filters.
// Calls Postgres function `get_age_group_spending(gender, min_member_spending, min_total_spending)`.
module.exports.getAgeGroupSpending = function getAgeGroupSpending({
    gender = null,
    minTotalSpending = 0,
    minMemberSpending = 0
}) {
    // Validate gender (must be 'M', 'F', or null)
    const allowedGenders = ['M', 'F', null];
    if (!allowedGenders.includes(gender)) throw new Error("Invalid gender");

    // Validate minTotalSpending (must be a non-negative number)
    const minTotal = parseFloat(minTotalSpending);
    if (isNaN(minTotal) || minTotal < 0) throw new Error("minTotalSpending must be a non-negative number");

    // Validate minMemberSpending (must be a non-negative number)
    const minMember = parseFloat(minMemberSpending);
    if (isNaN(minMember) || minMember < 0) throw new Error("minMemberSpending must be a non-negative number");

    const sql = `SELECT * FROM get_age_group_spending($1, $2, $3)`;
    const values = [gender, minMember, minTotal];

    return query(sql, values).then(result => result.rows);
};

// Retrieves top-selling products limited by count.
// Calls Postgres function `get_top_selling_products(limit)`.
module.exports.getTopSellingProducts = function getTopSellingProducts(limit = 10) {
    // Validate limit (must be a positive integer)
    const parsedLimit = parseInt(limit);
    if (isNaN(parsedLimit) || parsedLimit <= 0) throw new Error("limit must be a positive integer");

    const sql = `SELECT * FROM get_top_selling_products($1)`;
    return query(sql, [parsedLimit]).then(result => result.rows);
};