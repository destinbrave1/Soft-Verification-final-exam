
const router = require('express').Router();


import { getAllUsers, getUserById, CreateAdminAccount, Signin  } from '../controller/adminController';

router.get("/:id",getUserById );
router.get("/getAllUsers",getAllUsers);
router.post("/newAdmin",CreateAdminAccount);
router.post("/SignIn",Signin);



module.exports = router;