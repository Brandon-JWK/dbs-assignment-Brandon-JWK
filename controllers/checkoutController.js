const { EMPTY_RESULT_ERROR } = require('../errors');
const cartsModel = require('../models/cartsModel');
const checkoutModel = require('../models/checkoutModel');

// Get checkout summary with discount calculation
module.exports.getCheckoutSummary = function (req, res) {
    const { cart_id } = req.params;

    cartsModel.retrieveAll(parseInt(cart_id))
        .then(items => {
            return checkoutModel.calculateDiscount(items);
        })
        .then(summary => {
            res.json({ success: true, summary });
        })
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: err.message });
            }
            res.status(500).json({ error: err.message });
        });
};

// Place order (later will call the stored procedure)
module.exports.placeOrder = function (req, res) {
    const { cart_id } = req.params;

    // For now, just return success placeholder
    // Later: implement Prisma $executeRaw to call stored procedure "place_orders"
    res.json({ success: true, message: `Order placement for cart ${cart_id} will be implemented here.` });
};