require("dotenv").config();
const memberModel = require('../models/membersModel');
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const secretKey = process.env.JWT_SECRET_KEY;
const tokenDuration = process.env.JWT_EXPIRES_IN;   
const tokenAlgorithm = process.env.JWT_ALGORITHM;

// AuthController.js
module.exports.login = function (req, res, next) {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Account Number and password are required' });
    }

    let memberData;

    memberModel.retrieveByUsername(username)
        .then(function (member) {
            if (!member) {
                // Throw an error instead of returning a response
                throw { status: 401, message: 'Invalid Account Number or password' };
            }
            memberData = member;
            return bcrypt.compare(password, member.password);
        })
        .then(function (isMatch) {
            if (!isMatch) {
                // Throw an error instead of returning a response
                throw { status: 401, message: 'Wrong password' };
            }

            // Create a payload containing user information and a timestamp
            const payload = {
                memberId: memberData.id, 
                username: memberData.username, 
                role: memberData.role, 
                timestamp: new Date() 
            };

            // Generate a JWT token asynchronously
            return new Promise(function (resolve, reject) {
                jwt.sign(
                    payload, // Data to encode in the token
                    secretKey, // Secret key for signing the token
                    {
                        algorithm: tokenAlgorithm, // Algorithm to use for signing
                        expiresIn: tokenDuration // Token expiration duration
                    },
                    function (err, token) {
                        if (err) reject(err); // Reject the promise if an error occurs
                        else resolve(token); // Resolve the promise with the generated token
                    }
                );
            });
        })
        .then(function (token) {
            // Send a success response with the generated token and user details
            return res.status(200).json({
                message: 'Login successful', 
                token, 
                username: memberData.username, 
                memberId: memberData.id, 
                role: memberData.role 
            });
        })
        .catch(function (error) {
            console.error('Login error:', error);
            // Check if this is our custom error object
            if (error.status && error.message) {
                return res.status(error.status).json({ message: error.message });
            }
            // For other errors, sanitize before sending
            return res.status(500).json({ message: 'An internal server error occurred' });
        });
};

// Retrieve sales order summary with optional filters and sorting
module.exports.retrieveSalesOrderSummary = function (req, res) {
    const {
        gender = null,
        productType = null,
        ageGroup = null,
        startDate = null,
        endDate = null,
        sortBy = null
    } = req.query;

    // Validate date format if needed (e.g., YYYY-MM-DD)
    if ((startDate && isNaN(Date.parse(startDate))) || (endDate && isNaN(Date.parse(endDate)))) {
        return res.status(400).json({ error: "Invalid date format for startDate or endDate" });
    }

    // Validate gender if provided
    const allowedGenders = ['M', 'F', null];
    if (!allowedGenders.includes(gender)) {
        return res.status(400).json({ error: "Gender must be 'M', 'F', or omitted" });
    }

    // Validation for sortBy (ensure it's only one of the allowed fields)
    const allowedSortFields = ['total_spent', 'total_orders', 'total_quantity', null];
    if (sortBy && !allowedSortFields.includes(sortBy)) {
        return res.status(400).json({ error: "Invalid sortBy field" });
    }

    memberModel.retrieveSalesOrderSummary({
        gender,
        productType,
        ageGroup,
        startDate,
        endDate,
        sortBy
    })
    .then(summary => {
        res.json(summary);
    })
    .catch(err => {
        console.error("Error retrieving summary:", err);
        res.status(500).json({ error: "Failed to fetch summary data" });
    });
};


// Retrieve age group spending breakdown
module.exports.retrieveAgeGroupSpending = function (req, res) {
    const { gender, minTotalSpending, minMemberSpending } = req.query;

    // Validate gender if provided
    const allowedGenders = ['M', 'F', undefined];
    if (gender && !allowedGenders.includes(gender)) {
        return res.status(400).json({ error: "Gender must be 'M', 'F', or omitted" });
    }

    // Validate numeric values
    const parsedMinTotalSpending = parseFloat(minTotalSpending);
    const parsedMinMemberSpending = parseFloat(minMemberSpending);

    if (
        (minTotalSpending && isNaN(parsedMinTotalSpending)) ||
        (minMemberSpending && isNaN(parsedMinMemberSpending))
    ) {
        return res.status(400).json({ error: "Spending values must be valid numbers" });
    }

    memberModel.getAgeGroupSpending({
        gender: gender || null,
        minTotalSpending: parsedMinTotalSpending || 0,
        minMemberSpending: parsedMinMemberSpending || 0
    })
    .then(result => res.json(result))
    .catch(err => {
        console.error("Error retrieving age group spending:", err);
        res.status(500).json({ error: "Internal server error" });
    });
};


// Retrieve top-selling products
module.exports.retrieveTopSellingProducts = function (req, res) {
    const limit = parseInt(req.query.limitCount);

    // Validate limit
    if (req.query.limitCount !== undefined && (isNaN(limit) || limit <= 0)) {
        return res.status(400).json({ error: "limitCount must be a positive number" });
    }

    memberModel.getTopSellingProducts(limit || 10) // Default to 10 if not provided
    .then(result => res.json(result))
    .catch(err => {
        console.error("Error retrieving top products:", err);
        res.status(500).json({ error: "Internal server error" });
    });
};