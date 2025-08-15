const router = require('express').Router();


import { getAllUsers, getUserById, CreateAdminAccount, Signin, createBankAccount, performTransaction, getAllAccounts, getAllTransactions } from '../controller/adminController';


router.get("/usersProfile", getAllUsers);
router.post("/newAdmin", CreateAdminAccount);
router.post("/SignIn", Signin);
router.post("/createUserAccount", createBankAccount);
router.post("/performTransaction", performTransaction);
router.get("/userAccounts", getAllAccounts);
router.get("/TransactionHistory", getAllTransactions);
router.get("/:id", getUserById);


module.exports = router;
