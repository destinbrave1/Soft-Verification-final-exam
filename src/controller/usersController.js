import { User, Account, Transaction } from "../models/usersModel.js";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";

// Function to generate a random account number
const generateAccountNumber = () => {
    return Math.floor(1000000000 + Math.random() * 9000000000).toString();
};

// Error handling wrapper
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// Create a new user account
export const signup = asyncHandler(async (req, res, next) => {
    const { firstname, lastname, email, password } = req.body;

    if (!firstname) {
        return res.status(400).json({ message: "firstname is required" });
    }
    if (!lastname) {
        return res.status(400).json({ message: "lastname is required" });
    }
    if (!email) {
        return res.status(400).json({ message: "email is required" });
    }
    if (!password) {
        return res.status(400).json({ message: "password is required" });
    }
    if (password.length < 6) {
        return res.status(400).json({ message: "password should be at least 6" });
    }

    try {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "email already exists" });
        }

        const hashedPassword = await bcryptjs.hash(password, 10);
        const newUser = await User.create({
            firstname,
            lastname,
            email,
            password: hashedPassword,
        });

        res.status(201).json({ message: "User registered successfully", newUser });
    } catch (error) {
        console.error("Signup error:", error);
        res.status(500).json({ message: error.message });
    }
});

// Signin user
export const signin = asyncHandler(async (req, res, next) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
    }

    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: "email is not found" });
        }

        const isMatch = await bcryptjs.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: "password is incorrect" });
        }

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRES_IN,
        });

        res.status(201).json({ message: "logged-in successfully ", token });
    } catch (error) {
        console.error("Signin error:", error);
        res.status(500).json({ message: error.message });
    }
});

// Create bank account
export const createAccount = asyncHandler(async (req, res, next) => {
    const { owner, type, balance } = req.body;

    if (!owner) {
        return res.status(400).json({ message: "User ID (owner) is required" });
    }
    if (type !== "savings" && type !== "current") {
        return res.status(400).json({ message: "Account type must be 'savings' or 'current'" });
    }
    if (balance < 0) {
        return res.status(400).json({ message: "Initial balance must be a non-negative number" });
    }

    try {
        const userExists = await User.findById(owner);
        if (!userExists) {
            return res.status(404).json({ message: "User not found" });
        }

        const newAccount = await Account.create({
            owner,
            accountNumber: generateAccountNumber(),
            type,
            balance,
        });

        res.status(201).json({ message: "Bank account created successfully", account: newAccount });
    } catch (error) {
        console.error("Create account error:", error);
        res.status(500).json({ message: error.message });
    }
});

// Create a transaction
export const createTransaction = asyncHandler(async (req, res, next) => {
    const { accountNumber, type, cashier, amount } = req.body;

    if (!accountNumber || !type || !cashier || !amount) {
        return res.status(400).json({ message: "All fields are required" });
    }
    if (type !== "credit" && type !== "debit") {
        return res.status(400).json({ message: "Transaction type must be 'credit' or 'debit'" });
    }

    try {
        const account = await Account.findOne({ accountNumber });
        if (!account) {
            return res.status(404).json({ message: "Account not found" });
        }

        // Store the current balance as oldBalance before the transaction
        const oldBalance = account.balance;

        if (type === "debit" && oldBalance < amount) {
            return res.status(400).json({ message: "Insufficient balance" });
        }

        let newBalance = oldBalance;
        if (type === "credit") {
            newBalance += amount;
        } else {
            newBalance -= amount;
        }

        account.balance = newBalance;
        await account.save();

        const newTransaction = await Transaction.create({
            accountNumber,
            type,
            cashier,
            amount,
            oldBalance, // Include the old balance
            newBalance,
        });

        res.status(201).json({ message: "Transaction successful", transaction: newTransaction });
    } catch (error) {
        console.error("Transaction error:", error);
        res.status(500).json({ message: error.message });
    }
});


// Get all transactions
export const getAllTransactions = asyncHandler(async (req, res, next) => {
    try {
        const transactions = await Transaction.find();
        if (transactions.length === 0) {
            return res.status(404).json({ message: "No transaction found" });
        }

        res.status(200).json({ message: "transactions fetched successfully", transaction: transactions });
    } catch (error) {
        console.error("Get all transactions error:", error);
        res.status(500).json({ message: error.message });
    }
});

// Get a single transaction by ID
export const getTransactionById = asyncHandler(async (req, res, next) => {
    try {
        const { id } = req.params;
        const transaction = await Transaction.findById(id);

        if (!transaction) {
            return res.status(404).json({ message: "Transaction not found" });
        }

        res.status(200).json({ message: "transaction fetched successfully", transaction });
    } catch (error) {
        console.error("Get transaction by ID error:", error);
        res.status(500).json({ message: error.message });
    }
});
