import { User, Account, Transaction } from "../models/usersModel.js";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";

// Function to generate a random account number (returns a string)
const generateAccountNumber = () => {
    // Generates a 10-digit number and returns it as a string
    return Math.floor(1000000000 + Math.random() * 9000000000).toString();
};

// Error handling wrapper for async functions, consistent with usersController
const asyncHandler = (fn) => async (req, res, next) => {
    try {
        await fn(req, res, next);
    } catch (error) {
        console.error("AsyncHandler caught error:", error);
        // Use a generic 500 status for unexpected errors
        if (!res.headersSent) {
            res.status(500).json({ message: error.message || "An unexpected error occurred" });
        }
    }
};

// Create a new admin account
export const CreateAdminAccount = asyncHandler(async (req, res) => {
    const { firstname, lastname, email, password, isAdmin } = req.body;

    // Validation checks
    if (!firstname) return res.status(400).json({ message: "firstname is required" });
    if (!lastname) return res.status(400).json({ message: "lastname is required" });
    if (!email) return res.status(400).json({ message: "email is required" });
    if (!password) return res.status(400).json({ message: "password is required" });
    if (password.length < 6) {
        return res.status(400).json({ message: "password should be at least 6 characters" });
    }

    const emailExist = await User.findOne({ email });
    if (emailExist) return res.status(400).json({ message: "email already exists" });

    const hashedPassword = await bcryptjs.hash(password, 10);

    const newUser = await User.create({
        firstname,
        lastname,
        email,
        password: hashedPassword,
        isAdmin: isAdmin || true, // Default to true if not specified
    });

    res.status(201).json({
        message: "Staff account created successfully",
        user: newUser,
    });
});

// Admin sign-in (generates a JWT token)
export const Signin = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
        return res.status(400).json({ message: "email is not found" });
    }

    const validPass = await bcryptjs.compare(password, user.password);
    if (!validPass) {
        return res.status(400).json({ message: "password is incorrect" });
    }

    // Check if the user has admin privileges before signing them in
    if (!user.isAdmin) {
        return res.status(403).json({ message: "Access denied. Not an admin." });
    }

    const token = jwt.sign({ id: user._id, isAdmin: user.isAdmin }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN,
    });

    res.status(201).json({
        message: "Welcome back, logged-in successfully",
        token,
    });
});

// Get all users
export const getAllUsers = asyncHandler(async (req, res) => {
    const users = await User.find();
    if (users.length === 0) {
        return res.status(404).json({ message: "No user found" });
    }
    res.status(200).json({ message: "Users fetched successfully", users });
});

// Get a single user by ID
export const getUserById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const user = await User.findById(id);

    // Correct check for finding a single document
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ message: "User fetched successfully", user });
});

// Update a user's details (e.g., promote to admin, change details)
export const updateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updates = req.body;

    // You might want to filter what an admin can update here
    const user = await User.findByIdAndUpdate(id, updates, { new: true, runValidators: true });

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ message: "User updated successfully", user });
});


export const createBankAccount = asyncHandler(async (req, res) => {
    const { owner, type, balance } = req.body;

    if (!owner) return res.status(400).json({ message: "User ID (owner) is required" });
    if (!["savings", "current"].includes(type))
        return res.status(400).json({ message: "Account type must be 'savings' or 'current'" });
    if (balance === undefined || balance < 0 || typeof balance !== 'number')
        return res.status(400).json({ message: "Initial balance must be a non-negative number" });

    const userExists = await User.findById(owner);
    if (!userExists) return res.status(404).json({ message: "User not found" });

    // This loop is a good practice to ensure a unique account number
    let accountNumber;
    let existingAccount;
    do {
        accountNumber = generateAccountNumber();
        existingAccount = await Account.findOne({ accountNumber });
    } while (existingAccount);

    const newAccount = await Account.create({
        accountNumber,
        owner,
        type,
        status: "active",
        balance,
    });

    res.status(201).json({
        message: "Bank account created successfully",
        account: newAccount,
    });
});

export const getAllAccounts = asyncHandler(async (req, res) => {
    const accounts = await Account.find();
    if (accounts.length === 0) {
        return res.status(404).json({ message: "No accounts found" });
    }
    res.status(200).json({ message: "Accounts fetched successfully", accounts });
});

export const performTransaction = asyncHandler(async (req, res) => {
    const { accountNumber, type, cashier, amount } = req.body;

    if (!accountNumber || !type || !cashier || typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ message: "All fields are required, and amount must be a positive number" });
    }
    if (!["credit", "debit"].includes(type)) {
        return res.status(400).json({ message: "Transaction type must be 'credit' or 'debit'" });
    }

    const account = await Account.findOne({ accountNumber });
    if (!account) {
        return res.status(404).json({ message: "Account not found" });
    }

    const oldBalance = account.balance;
    let newBalance = oldBalance;

    if (type === "debit") {
        if (oldBalance < amount) {
            return res.status(400).json({ message: "Insufficient balance" });
        }
        newBalance -= amount;
    } else { // type is "credit"
        newBalance += amount;
    }

    const newTransaction = await Transaction.create({
        type,
        accountNumber,
        cashier,
        amount,
        oldBalance,
        newBalance
    });

    account.balance = newBalance;
    await account.save();

    res.status(201).json({
        message: "Transaction successful",
        transaction: newTransaction
    });
});

export const getAllTransactions = asyncHandler(async (req, res) => {
    const transactions = await Transaction.find();
    if (transactions.length === 0) {
        return res.status(404).json({ message: "No transactions found" });
    }
    res.status(200).json({ message: "Transactions fetched successfully", transactions });
});
