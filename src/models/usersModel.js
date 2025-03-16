import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({

    email : {type: String, required: true, unique:true},
    firstname: {type: String, required : true,},
    lastname: {type: String, required : true},
    password :{type: String, required:true},
    isAdmin :{ type: Boolean, required: true, default:"false"}
});
const AccountSchema = new mongoose.Schema({
    accountNumber: { type: Number, required: true, unique: true },
    createdOn: { type: Date, default: Date.now },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true }, // References User model
    type: { type: String, required: true, enum: ["savings", "current"] }, 
    status: { type: String, required: true, enum: ["active", "deactived"], default: "active" }, 
    balance: { type: Number, required: true, default: 0.0 }
});

const User= mongoose.model("users", UserSchema);

const Account = mongoose.model("accounts", AccountSchema);


export {User, Account};