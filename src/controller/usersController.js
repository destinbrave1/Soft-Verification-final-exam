import { User, Account, Transaction } from "../models/usersModel.js";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";

// Function to generate a random account number
const generateAccountNumber = () => {
    // Generates a 10-digit number
    return Math.floor(1000000000 + Math.random() * 9000000000).toString();
};

// Error handling wrapper - UPDATED FOR ASYNC/AWAIT
// This ensures that the wrapped function's asynchronous operations
// are properly awaited, allowing Jest to correctly track mock calls.
const asyncHandler = (fn) => async (req, res, next) => {
    try {
        await fn(req, res, next);
    } catch (error) {
        // Log the error for debugging purposes
        console.error("AsyncHandler caught error:", error);
        // Pass the error to the next middleware (e.g., a global error handler)
        // or handle it directly here if you prefer.
        // For consistent error responses, we'll send a 500 status.
        if (!res.headersSent) { // Prevent "Cannot set headers after they are sent" error
            res.status(500).json({ message: error.message || "An unexpected error occurred" });
        }
    }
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

    // Wrapped in try-catch by asyncHandler, but inner try-catch is still useful
    // for specific error handling before the global handler.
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
        // This catch block will send a specific error message for signup issues.
        // If this isn't caught here, asyncHandler's catch will handle it.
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
    // Validate account type before DB interaction
    if (type !== "savings" && type !== "current") {
        return res.status(400).json({ message: "Account type must be 'savings' or 'current'" });
    }
    // Validate balance before DB interaction
    if (typeof balance !== 'number' || balance < 0) { // Added typeof check for robustness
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

    // Basic validation for required fields
    if (!accountNumber || !type || !cashier || typeof amount !== 'number') { // Added typeof amount
        return res.status(400).json({ message: "All fields (accountNumber, type, cashier, amount) are required and amount must be a number" });
    }
    if (type !== "credit" && type !== "debit") {
        return res.status(400).json({ message: "Transaction type must be 'credit' or 'debit'" });
    }
    if (amount <= 0) { // Ensure amount is positive for any transaction
        return res.status(400).json({ message: "Amount must be a positive number" });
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
        } else { // type must be "debit" at this point due to earlier validation
            newBalance -= amount;
        }

        account.balance = newBalance;
        await account.save(); // Save the updated account balance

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
