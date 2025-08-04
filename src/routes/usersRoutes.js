import express from "express";
import {
  SignUp,
  Signin,
  createBankAccount,
  getAllTransaction,
  getTransactionById,
  performTransaction,
} from "../controller/usersController.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/signup", SignUp);
router.post("/signin", Signin);

router.post("/createAccount", verifyToken, createBankAccount);
router.post("/transaction", verifyToken, performTransaction);
router.get("/TransactionHistory", verifyToken, getAllTransaction);
router.get("/transaction/:id", verifyToken, getTransactionById);

export default router;
