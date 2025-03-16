
const router = require('express').Router();


import { SignUp, Signin, createBankAccount } from '../controller/usersController';

router.post('/SignUp',SignUp);
router.post('/SignIn',Signin);
router.post('/createAccount',createBankAccount);



module.exports = router;