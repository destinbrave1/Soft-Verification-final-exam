
const router = require('express').Router();


import { getAllUsers, getUserById  } from '../controller/adminController';

router.get("/:id",getUserById );
router.get("/getAllUsers",getAllUsers);



module.exports = router;