import User from "../models/usersModel";
const bcrypt = require('bcryptjs');

export const CreateAdminAccount = async(req,res) =>{
    try{
      // Hashing the password now
      const salt = await bcrypt.genSalt(10);
      const HashedP = await bcrypt.hash(req.body.password, salt);
      const email = req.body.email;
      const firstname =req.body.firstname;
      const lastname = req.body.lastname;
      const password = HashedP;
      const isAdmin = req.body.isAdmin;
      
      const emailExist = await User.findOne({email:req.body.email});
;  
    if(!email){
        return res.status(400).json({message : "email is required"});
    }
    if(emailExist) return res.status(400).json({message : "email already exists"});
    if(!firstname){
        return res.status(400).json({message : "firstname is required"});
    }
    if(!lastname){
        return res.status(400).json({message : "lastname is required"});
    }
    if(!password ){
        return res.status(400).json({message : "password is required"});
    }
    if(password.length < 6 ){
        return res.status(400).json({message : "password should be at least 6"});
    }

    const newUser= new User({
        email,
        firstname,
        lastname,
        password,
        isAdmin
    });
    await newUser.save();
    return res.status(201).json({
        message : "staff account created successfully",
        newUser,
    });
    }catch(error){
        return res.status(500).json({
            message: error.message
        });
    }
}

export const Signin = async(req,res) =>{
    try{

    const user = await User.findOne({email:req.body.email});

    if(!user){
        return res.status(400).json({message : "email is not found"});  
    }
    
    const validPass = await bcrypt.compare(req.body.password, user.password)
    if(!validPass) return res.status(400).json({message : "password is incorrect"}); 
    else{
         return res.status(201).json({
        message : "welcome back, \nlogged-in successfully "})
    }
    
    }catch(error){
        return res.status(500).json({
            message: error.message
        });
    }
}

export const getAllUsers = async(req,res) =>{
    try{
        const users = await User.find();
        if(users.length < 1){
            return res.status(404).json({message:" No user found"})
        }else{
            res.status(200).json({message: "users fetched successfully", users});
        }

    }catch(error){
        return res.status(500).json({message: error.message});
    }
}

export const getUserById = async(req,res)=>{

try{
   const {id} =req.params;
//    const id = req.params.id;
   const user= await User.findById(id);
   if(user.length < 1){
    res.status(404).json({message:"user not found"});
   }
   else{
    res.status(200).json({message: "users fetched successfully", user});
   }

 }catch(error){
        return res.status(500).json({message: error.message});
    }
}
