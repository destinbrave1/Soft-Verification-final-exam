import {
    CreateAdminAccount,
    Signin,
    getAllUsers,
    getUserById,
    updateUser,
    createBankAccount,
    getAllAccounts,
    performTransaction,
    getAllTransactions
} from '../controller/adminController.js';
import { User, Account, Transaction } from '../models/usersModel.js';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Mock all external modules to control their behavior in tests
jest.mock('../models/usersModel.js', () => ({
    User: {
        findOne: jest.fn(),
        create: jest.fn(),
        findById: jest.fn(),
        findByIdAndUpdate: jest.fn(),
    },
    Account: {
        findOne: jest.fn(),
        create: jest.fn(),
        find: jest.fn(),
        save: jest.fn(), // Account instances have a save method
    },
    Transaction: {
        find: jest.fn(),
        create: jest.fn(),
    },
}));

jest.mock('bcryptjs');
jest.mock('jsonwebtoken');

// Mock environment variables for consistent JWT behavior
const mockProcessEnv = {
    JWT_SECRET: 'hjd349sj49394fjshfkejh399dfeere',
    JWT_EXPIRES_IN: '1h',
};

// Store original process.env to restore it after all tests
const originalProcessEnv = process.env;

// Spy on console.error to prevent test logs from cluttering output
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

beforeAll(() => {
    // Apply mock environment variables before any tests run
    process.env = { ...originalProcessEnv, ...mockProcessEnv };
});

afterAll(() => {
    // Restore original environment variables after all tests are done
    process.env = originalProcessEnv;
    // Restore console.error spy
    mockConsoleError.mockRestore();
});

describe('Admin Controller', () => {
    let req, res, next;

    beforeEach(() => {
        // Clear all mock calls before each test to ensure isolation
        jest.clearAllMocks();
        // Reset request, response, and next mock objects for each test
        req = {
            body: {},
            params: {},
            headers: {},
        };
        res = {
            // Mock status to allow chaining .json() calls
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        };
        // Mock next function for middleware tests
        next = jest.fn();

        // Since some of our controller functions are defined as `asyncHandler` without `next`,
        // we'll explicitly mock the `save` method on any mocked Mongoose document
        User.prototype.save = jest.fn();
        Account.prototype.save = jest.fn();
    });

    describe('CreateAdminAccount', () => {
        it('should successfully create a new admin user', async () => {
            const mockHashedPassword = 'mockedHashedPassword';
            const mockAdminUser = {
                _id: 'admin123',
                firstname: 'Admin',
                lastname: 'User',
                email: 'admin@example.com',
                password: mockHashedPassword,
                isAdmin: true
            };

            User.findOne.mockResolvedValue(null);
            bcryptjs.hash.mockResolvedValue(mockHashedPassword);
            User.create.mockResolvedValue(mockAdminUser);

            req.body = {
                firstname: 'Admin',
                lastname: 'User',
                email: 'admin@example.com',
                password: 'password123',
            };

            await CreateAdminAccount(req, res);

            expect(User.findOne).toHaveBeenCalledWith({ email: 'admin@example.com' });
            expect(bcryptjs.hash).toHaveBeenCalledWith('password123', 10);
            expect(User.create).toHaveBeenCalledWith({
                firstname: 'Admin',
                lastname: 'User',
                email: 'admin@example.com',
                password: mockHashedPassword,
                isAdmin: true,
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Staff account created successfully',
                user: mockAdminUser,
            });
        });

        it('should return 400 if email already exists', async () => {
            User.findOne.mockResolvedValueOnce({ email: 'admin@example.com' });
            req.body = {
                firstname: 'Admin',
                lastname: 'User',
                email: 'admin@example.com',
                password: 'password123',
            };
            await CreateAdminAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'email already exists' });
        });

        it('should return 400 if a required field is missing', async () => {
            req.body = {
                firstname: 'Admin',
                lastname: 'User',
                email: 'admin@example.com',
            };
            await CreateAdminAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'password is required' });
        });

        it('should return 400 if password is less than 6 characters', async () => {
            req.body = {
                firstname: 'Admin',
                lastname: 'User',
                email: 'admin@example.com',
                password: '123',
            };
            await CreateAdminAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'password should be at least 6 characters' });
        });
    });

    describe('Signin', () => {
        it('should successfully sign in an admin user and return a token', async () => {
            const mockAdminUser = {
                _id: 'admin123',
                email: 'admin@example.com',
                password: 'hashedPassword123',
                isAdmin: true
            };
            const mockToken = 'mock-jwt-token';

            User.findOne.mockResolvedValue(mockAdminUser);
            bcryptjs.compare.mockResolvedValue(true);
            jwt.sign.mockReturnValue(mockToken);

            req.body = {
                email: 'admin@example.com',
                password: 'password123',
            };

            await Signin(req, res);

            expect(jwt.sign).toHaveBeenCalledWith(
                { id: 'admin123', isAdmin: true },
                mockProcessEnv.JWT_SECRET,
                { expiresIn: mockProcessEnv.JWT_EXPIRES_IN }
            );
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Welcome back, logged-in successfully',
                token: mockToken,
            });
        });

        it('should return 403 if the user is not an admin', async () => {
            const mockUser = {
                _id: 'user123',
                email: 'user@example.com',
                password: 'hashedPassword123',
                isAdmin: false
            };

            User.findOne.mockResolvedValue(mockUser);
            bcryptjs.compare.mockResolvedValue(true);

            req.body = {
                email: 'user@example.com',
                password: 'password123',
            };

            await Signin(req, res);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith({ message: 'Access denied. Not an admin.' });
        });

        it('should return 400 if password is incorrect', async () => {
            const mockAdminUser = { email: 'admin@example.com', password: 'hashedPassword123', isAdmin: true };
            User.findOne.mockResolvedValue(mockAdminUser);
            bcryptjs.compare.mockResolvedValue(false);

            req.body = {
                email: 'admin@example.com',
                password: 'wrongpassword',
            };

            await Signin(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'password is incorrect' });
        });

        it('should return 400 if user is not found', async () => {
            User.findOne.mockResolvedValueOnce(null);
            req.body = {
                email: 'nonexistent@example.com',
                password: 'password123',
            };
            await Signin(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'email is not found' });
        });
    });

    describe('getAllUsers', () => {
        it('should return all users', async () => {
            const mockUsers = [{ _id: 'user1' }, { _id: 'user2' }];
            User.find.mockResolvedValue(mockUsers);

            await getAllUsers(req, res);

            expect(User.find).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Users fetched successfully',
                users: mockUsers,
            });
        });

        it('should return 404 if no users are found', async () => {
            User.find.mockResolvedValue([]);

            await getAllUsers(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'No user found' });
        });
    });

    describe('getUserById', () => {
        it('should return a single user by ID', async () => {
            const mockUser = { _id: 'user123', email: 'test@user.com' };
            User.findById.mockResolvedValue(mockUser);

            req.params.id = 'user123';
            await getUserById(req, res);

            expect(User.findById).toHaveBeenCalledWith('user123');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'User fetched successfully',
                user: mockUser,
            });
        });

        it('should return 404 if user is not found', async () => {
            User.findById.mockResolvedValue(null);

            req.params.id = 'nonexistent-id';
            await getUserById(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'User not found' });
        });
    });

    describe('updateUser', () => {
        it('should successfully update a user', async () => {
            const updatedUser = { _id: 'user123', firstname: 'Jane', isAdmin: true };
            User.findByIdAndUpdate.mockResolvedValue(updatedUser);

            req.params.id = 'user123';
            req.body = { firstname: 'Jane', isAdmin: true };
            await updateUser(req, res);

            expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user123', { firstname: 'Jane', isAdmin: true }, { new: true, runValidators: true });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'User updated successfully',
                user: updatedUser,
            });
        });

        it('should return 404 if user to update is not found', async () => {
            User.findByIdAndUpdate.mockResolvedValue(null);

            req.params.id = 'nonexistent-id';
            req.body = { firstname: 'Jane' };
            await updateUser(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'User not found' });
        });
    });

    describe('createBankAccount', () => {
        it('should successfully create a new bank account', async () => {
            const mockUser = { _id: 'user123' };
            const mockAccount = {
                _id: 'account123',
                owner: 'user123',
                accountNumber: '1234567890',
                type: 'savings',
                balance: 100,
            };

            User.findById.mockResolvedValue(mockUser);
            Account.findOne.mockResolvedValue(null); // Ensure no existing account number
            Account.create.mockResolvedValue(mockAccount);

            req.body = {
                owner: 'user123',
                type: 'savings',
                balance: 100,
            };

            await createBankAccount(req, res);

            expect(User.findById).toHaveBeenCalledWith('user123');
            expect(Account.findOne).toHaveBeenCalled(); // Check that it looked for a unique account number
            expect(Account.create).toHaveBeenCalledWith({
                accountNumber: expect.any(String),
                owner: 'user123',
                type: 'savings',
                status: 'active',
                balance: 100,
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Bank account created successfully',
                account: mockAccount,
            });
        });

        it('should return 400 for an invalid account type', async () => {
            req.body = {
                owner: 'user123',
                type: 'invalid',
                balance: 100,
            };
            await createBankAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: "Account type must be 'savings' or 'current'" });
        });

        it('should return 404 if the user is not found', async () => {
            User.findById.mockResolvedValue(null);
            req.body = {
                owner: 'user123',
                type: 'savings',
                balance: 100,
            };
            await createBankAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'User not found' });
        });
    });

    describe('getAllAccounts', () => {
        it('should return all accounts', async () => {
            const mockAccounts = [{ _id: 'acc1' }, { _id: 'acc2' }];
            Account.find.mockResolvedValue(mockAccounts);

            await getAllAccounts(req, res);

            expect(Account.find).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Accounts fetched successfully',
                accounts: mockAccounts,
            });
        });

        it('should return 404 if no accounts are found', async () => {
            Account.find.mockResolvedValue([]);
            await getAllAccounts(req, res);
            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'No accounts found' });
        });
    });

    describe('performTransaction', () => {
        it('should successfully handle a credit transaction', async () => {
            const mockAccount = {
                accountNumber: '1234567890',
                balance: 1000,
                save: jest.fn().mockResolvedValue(true),
            };
            const mockTransaction = {
                accountNumber: '1234567890',
                type: 'credit',
                cashier: 'cashier1',
                amount: 500,
                oldBalance: 1000,
                newBalance: 1500,
            };

            Account.findOne.mockResolvedValue(mockAccount);
            Transaction.create.mockResolvedValue(mockTransaction);

            req.body = {
                accountNumber: '1234567890',
                type: 'credit',
                cashier: 'cashier1',
                amount: 500,
            };

            await performTransaction(req, res);

            expect(mockAccount.balance).toBe(1500);
            expect(Transaction.create).toHaveBeenCalledWith(
                expect.objectContaining({ type: 'credit', amount: 500, oldBalance: 1000, newBalance: 1500 })
            );
            expect(mockAccount.save).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: "Transaction successful",
                transaction: mockTransaction
            });
        });

        it('should return 400 for insufficient balance on a debit transaction', async () => {
            const mockAccount = {
                accountNumber: '1234567890',
                balance: 1000,
                save: jest.fn().mockResolvedValue(true),
            };
            Account.findOne.mockResolvedValue(mockAccount);

            req.body = {
                accountNumber: '1234567890',
                type: 'debit',
                cashier: 'cashier1',
                amount: 1200,
            };

            await performTransaction(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'Insufficient balance' });
            expect(mockAccount.save).not.toHaveBeenCalled();
        });
    });

    describe('getAllTransactions', () => {
        it('should return all transactions', async () => {
            const mockTransactions = [{ _id: 'tx1' }, { _id: 'tx2' }];
            Transaction.find.mockResolvedValue(mockTransactions);

            await getAllTransactions(req, res);

            expect(Transaction.find).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Transactions fetched successfully',
                transactions: mockTransactions,
            });
        });

        it('should return 404 if no transactions are found', async () => {
            Transaction.find.mockResolvedValue([]);
            await getAllTransactions(req, res);
            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'No transactions found' });
        });
    });
});
