const { handleError } = require('../utils/http');
const moneyPlan = require('../services/moneyPlanService');
const { loadGoals } = require('./plannerGoalController');

// Planning figures only: no handler here creates, changes or deletes a transaction.

const respond = async (res, userId, year, month, status = 200) => {
  res.status(status).json({ success: true, ...(await moneyPlan.get(userId, year, month, loadGoals)) });
};

const getPlan = async (req, res) => {
  try {
    await respond(res, req.user.id, req.query.year, req.query.month);
  } catch (error) {
    handleError(res, error, 'moneyPlan.get');
  }
};

const setUpPlan = async (req, res) => {
  try {
    const { year, month, mode, income } = req.body;
    await moneyPlan.setUp(req.user.id, year, month, { mode, income });
    await respond(res, req.user.id, year, month, 201);
  } catch (error) {
    handleError(res, error, 'moneyPlan.setUp');
  }
};

const addLine = async (req, res) => {
  try {
    await moneyPlan.addLine(req.user.id, req.body);
    await respond(res, req.user.id, req.body.year, req.body.month, 201);
  } catch (error) {
    handleError(res, error, 'moneyPlan.addLine');
  }
};

const updateLine = async (req, res) => {
  try {
    const { year, month } = await moneyPlan.updateLine(req.user.id, req.params.id, req.body);
    await respond(res, req.user.id, year, month);
  } catch (error) {
    handleError(res, error, 'moneyPlan.updateLine');
  }
};

const deleteLine = async (req, res) => {
  try {
    const { year, month } = await moneyPlan.deleteLine(req.user.id, req.params.id);
    await respond(res, req.user.id, year, month);
  } catch (error) {
    handleError(res, error, 'moneyPlan.deleteLine');
  }
};

const resetPlan = async (req, res) => {
  try {
    await moneyPlan.reset(req.user.id, req.body.year, req.body.month);
    await respond(res, req.user.id, req.body.year, req.body.month);
  } catch (error) {
    handleError(res, error, 'moneyPlan.reset');
  }
};

module.exports = { getPlan, setUpPlan, addLine, updateLine, deleteLine, resetPlan };
