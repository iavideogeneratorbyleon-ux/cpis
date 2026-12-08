import dotenv from "dotenv";
import mongoose from "mongoose";

import {
    connectDatabase,
} from "../config/database.js";

dotenv.config();

const verifyTransactions = async (): Promise<void> => {
    try {
        await connectDatabase();

        const db = mongoose.connection.db;

        if (!db || db.databaseName !== "cpis") {
            throw new Error(
                "Expected CPIS database connection"
            );
        }

        const session = await mongoose.startSession();

        try {
            session.startTransaction();

            await db
                .collection("project_memory_metadata")
                .findOne({}, { session });

            await session.commitTransaction();

            console.log(
                "Transaction support: VERIFIED"
            );

            console.log(
                "Transaction committed successfully"
            );

            console.log(
                "No documents were modified"
            );

        } finally {
            if (session.inTransaction()) {
                await session.abortTransaction();
            }

            await session.endSession();
        }

    } catch (error) {
        console.error(
            "Transaction verification failed:",
            error instanceof Error
                ? error.message
                : "Unknown error"
        );

        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

void verifyTransactions();