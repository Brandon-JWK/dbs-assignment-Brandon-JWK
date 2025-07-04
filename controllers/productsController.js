const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');
const productsModel = require('../models/productsModel');

// Retrieve a product by its unique code
module.exports.retrieveById = function (req, res) {
    const code = req.params.code;

    // Ensure code is a non-empty string
    if (!code || typeof code !== 'string' || code.trim() === '') {
        return res.status(400).json({ error: "Invalid or missing product code" });
    }

    return productsModel
        .retrieveById(code.trim())
        .then(function (product) {
            // Successfully found product
            return res.json({ product: product });
        })
        .catch(function (error) {
            console.error("Error retrieving product by code:", error);

            // If no product found, send 404
            if (error instanceof EMPTY_RESULT_ERROR || error.message === 'Product not found!') {
                return res.status(404).json({ error: "Product not found" });
            }

            // Unexpected server error
            return res.status(500).json({ error: "Server error: " + error.message });
        });
};


// Retrieve all products in the system
module.exports.retrieveAll = function (req, res) {
    return productsModel
        .retrieveAll()
        .then(function (products) {
            // Return all products in a JSON array
            return res.json({ products: products });
        })
        .catch(function (error) {
            console.error("Error retrieving all products:", error);

            // Server error fallback
            return res.status(500).json({ error: "Server error: " + error.message });
        });
};