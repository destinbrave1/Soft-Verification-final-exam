import { Router } from "express";
import {
  signup,
  signin,
  createAccount,
  createTransaction, // Corrected import
  getAllTransactions,
  getTransactionById
} from "../controller/usersController.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = Router();

router.post("/signup", signup);
router.post("/signin", signin);
router.post("/createAccount", verifyToken, createAccount);
router.post("/transaction", verifyToken, createTransaction); // Corrected function name
router.get("/TransactionHistory", verifyToken, getAllTransactions);
router.get("/transaction/:id", verifyToken, getTransactionById);

export default router;
