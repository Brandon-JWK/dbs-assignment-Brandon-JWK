const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');
const saleOrdersModel = require('../models/saleOrdersModel');
const membersModel = require('../models/membersModel');

module.exports.retrieveByMember = async (req, res) => {
  try {
    const memberId = req.user.id; // assuming jwt sets req.user
    const rows = await saleOrdersModel.retrieveAll(memberId);
    res.json({ orders: rows });
  } catch (err) {
    if (err instanceof EMPTY_RESULT_ERROR) return res.status(404).json({ error: err.message });
    res.status(400).json({ error: err.message });
  }
};


module.exports.retrieveAll = function (req, res) {
    let memberId = req.user.memberId;

    membersModel
        .isAdmin(memberId)
        .then(function (isAdmin) {
            if (isAdmin) {
                memberId = null;
            }

            return saleOrdersModel.retrieveAll(memberId);
        })
        .then(function (saleOrders) {
            return res.json({ saleOrders: saleOrders });
        })
        .catch(function (error) {
            console.error(error);
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message });
        });

}