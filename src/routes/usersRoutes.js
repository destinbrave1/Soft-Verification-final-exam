
const router = require('express').Router();


import { SignUp, Signin, createBankAccount, getAllTransaction, getTransactionById } from '../controller/usersController';

router.post('/SignUp',SignUp);
router.post('/SignIn',Signin);
router.post('/createAccount',createBankAccount);
router.get("/TransactionHistory",getAllTransaction);
router.get("/:id",getTransactionById );


module.exports = router;