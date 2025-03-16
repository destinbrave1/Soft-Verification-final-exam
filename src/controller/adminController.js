import User from "../models/usersModel";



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
