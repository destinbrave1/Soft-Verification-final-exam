
const router = require('express').Router();


import { SignUp, Signin } from '../controller/usersController';

router.post('/SignUp',SignUp);
router.post('/SignIn',Signin);



module.exports = router;