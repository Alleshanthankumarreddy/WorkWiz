import WorkerDocument from "../Models/WorkerDocumentModel.js";
import workerBankModel from "../Models/WorkerBankDetailsModel.js";
import Worker from "../Models/WorkerModel.js";

const getWorkerDocuments = async (req, res) => {
  try {
    const { workerId } = req.body;

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: "workerId is required"
      });
    }

    const worker = await Worker.findOne({userId : workerId});   // ✅ FIXED

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker not found"
      });
    }

    const documents = await WorkerDocument
      .find({ userId: worker.userId })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      documents
    });

  } catch (error) {
    console.error("Get worker documents error:", error);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

const getWorkerBankDetails = async (req, res) => {
  try {
    const { workerId } = req.body;

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: "workerId is required"
      });
    }

    const worker = await Worker.findOne({userId : workerId});   // ✅ FIXED

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker not found"
      });
    }

    const bankDetails = await workerBankModel.findOne({
      userId: worker.userId
    });

    if (!bankDetails) {
      return res.status(404).json({
        success: false,
        message: "Bank details not found"
      });
    }

    res.status(200).json({
      success: true,
      data: {
        accountHolderName: bankDetails.accountHolderName,
        bankName: bankDetails.bankName,
        ifscCode: bankDetails.ifscCode,
        upiId: bankDetails.upiId,
        isVerified: bankDetails.isVerified,
        accountNumber: bankDetails.accountNumber
      }
    });

  } catch (error) {
    console.error("Get Bank Details Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch bank details"
    });
  }
};

const verifyDocumentsAndBankDetails = async (req, res) => {
  try {
    const { workerId } = req.body;

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: "workerId is required",
      });
    }

    /* ---------------- FIND WORKER ---------------- */

    const worker = await Worker.findOne({userId : workerId});

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker not found",
      });
    }

    const userId = worker.userId;

    /* ---------------- VERIFY ALL DOCUMENTS ---------------- */

    await WorkerDocument.updateMany(
      { userId },
      {
        verified: true,
        verifiedAt: new Date(),
        adminRemarks: "Verified by admin",
      }
    );

    /* ---------------- VERIFY BANK DETAILS ---------------- */

    await workerBankModel.findOneAndUpdate(
      { userId },
      {
        isVerified: true,
      }
    );

    /* ---------------- APPROVE WORKER ---------------- */

    worker.approved = true;
    await worker.save();

    res.status(200).json({
      success: true,
      message: "Worker, documents, and bank details verified successfully",
    });

  } catch (error) {
    console.error("Verify Worker Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify worker",
    });
  }
};

export { getWorkerBankDetails, getWorkerDocuments, verifyDocumentsAndBankDetails }