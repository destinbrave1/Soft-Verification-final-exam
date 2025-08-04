import express from "express";
import {
  SignUp,
  Signin,
  createBankAccount,
  getAllTransaction,
  getTransactionById,
  performTransaction,
} from "../controller/usersController.js";

const router = express.Router();

// Auth
router.post("/signup", SignUp);
router.post("/signin", Signin);

// Bank Account
router.post("/createAccount", createBankAccount);

// Transactions
router.post("/transaction", performTransaction);
router.get("/TransactionHistory", getAllTransaction);
router.get("/transaction/:id", getTransactionById);

export default router;
