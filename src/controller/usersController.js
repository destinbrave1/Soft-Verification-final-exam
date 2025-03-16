import { User, Account } from "../models/usersModel.js"; 


const bcrypt = require('bcryptjs');

export const SignUp = async(req,res) =>{
    try{
      // Hashing the password now
      const salt = await bcrypt.genSalt(10);
      const HashedP = await bcrypt.hash(req.body.password, salt);
      const email = req.body.email;
      const firstname =req.body.firstname;
      const lastname = req.body.lastname;
      const password = HashedP;
      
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
        password
    });
    await newUser.save();
    return res.status(201).json({
        message : "User registered successfully",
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
        message : "logged-in successfully "})
    }
    
    }catch(error){
        return res.status(500).json({
            message: error.message
        });
    }
}


const generateAccountNumber = () => {
    return Math.floor(1000000000 + Math.random() * 9000000000); 
};

export const createBankAccount = async (req, res) => {
    try {
        const { owner, type, balance } = req.body;

        if (!owner) return res.status(400).json({ message: "User ID (owner) is required" });
        if (!type || !["savings", "current"].includes(type))
            return res.status(400).json({ message: "Account type must be 'savings' or 'current'" });
        if (balance === undefined || balance < 0)
            return res.status(400).json({ message: "Initial balance must be a non-negative number" });

        const userExists = await User.findById(owner);
        if (!userExists) return res.status(404).json({ message: "User not found" });

        let accountNumber;
        let existingAccount;
        do {
            accountNumber = generateAccountNumber();
            existingAccount = await Account.findOne({ accountNumber });
        } while (existingAccount); 

        const newAccount = new Account({
            accountNumber,
            owner,
            type,
            status: "active", 
            balance,
        });

 
        await newAccount.save();

        return res.status(201).json({
            message: "Bank account created successfully",
            account: newAccount,
        });

    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};
