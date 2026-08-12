import express from "express";
import { getWorkerBankDetails, verifyDocumentsAndBankDetails } from "../Controllers/AdminController.js";
import { getWorkerDocuments } from "../Controllers/AdminController.js";

const adminRouter = express.Router();

adminRouter.post("/getWorkerBankDetails" , getWorkerBankDetails);
adminRouter.post("/getWorkerDocuments", getWorkerDocuments);
adminRouter.post("/verifyDocumentsAndBankDetails", verifyDocumentsAndBankDetails)

export default adminRouter;