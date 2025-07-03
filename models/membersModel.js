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

module.exports.retrieveSalesOrderSummary = function retrieveSalesOrderSummary({
    gender = null,
    productType = null,
    ageGroup = null,
    startDate = null,
    endDate = null,
    sortBy = null
}) {
    const sql = `SELECT * FROM get_sale_order_summary($1, $2, $3, $4, $5, $6)`;
    const values = [gender, productType, ageGroup, startDate, endDate, sortBy];

    return query(sql, values).then(result => result.rows);
};

module.exports.getAgeGroupSpending = function getAgeGroupSpending({ gender = null, minTotalSpending = 0, minMemberSpending = 0 }) {
    const sql = `SELECT * FROM get_age_group_spending($1, $2, $3)`;
    const values = [gender, minTotalSpending, minMemberSpending];
    return query(sql, values).then(result => result.rows);
};

module.exports.getTopSellingProducts = function getTopSellingProducts(limit = 10) {
    const sql = `SELECT * FROM get_top_selling_products($1)`;
    return query(sql, [limit]).then(result => result.rows);
};

module.exports.getAverageOrderValuePerMember = function getAverageOrderValuePerMember() {
    const sql = `SELECT * FROM get_average_order_value_per_member()`;
    return query(sql).then(result => result.rows);
};
