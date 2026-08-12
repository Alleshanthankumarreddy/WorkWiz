import mongoose from "mongoose";

const payoutSchema = new mongoose.Schema(

  {

    /* ---------------- REFERENCES ---------------- */

    workerId: {

      type: mongoose.Schema.Types.ObjectId,

      ref: "User",

      required: true

    },

    customerId: {

      type: mongoose.Schema.Types.ObjectId,

      ref: "User",

      required: true

    },

    bookingId: {

      type: mongoose.Schema.Types.ObjectId,

      ref: "Booking",

      required: true

    },

    /* ---------------- PAYOUT TYPE ---------------- */

    payoutType: {

      type: String,

      enum: [

        "cancellation_compensation",

        "manual_adjustment"

      ],

      default:
        "cancellation_compensation"

    },

    /* ---------------- AMOUNT DETAILS ---------------- */

    totalAdvanceAmount: {

      type: Number,

      required: true

    },

    workerAmount: {

      type: Number,

      required: true

    },

    customerRefundAmount: {

      type: Number,

      required: true

    },

    platformCommission: {

      type: Number,

      default: 0

    },

    currency: {

      type: String,

      default: "INR"

    },

    /* ---------------- CUSTOMER SNAPSHOT ---------------- */

    customerDetails: {

      customerName: {

        type: String,

        required: true

      },

      customerPhone: {

        type: String,

        required: true

      },

      customerUpiId: {

        type: String,

        required: true

      }

    },

    /* ---------------- WORKER BANK SNAPSHOT ---------------- */

    workerBankDetails: {

      accountHolderName: {

        type: String,

        required: true

      },

      bankName: {

        type: String,

        required: true

      },

      accountNumber: {

        type: String,

        required: true

      },

      ifscCode: {

        type: String,

        required: true

      },

      upiId: {

        type: String

      }

    },

    /* ---------------- CANCELLATION DETAILS ---------------- */

    cancellationDetails: {

      cancelledBy: {

        type: String,

        enum: [

          "customer",

          "worker"

        ],

        required: true

      },

      cancellationReason: {

        type: String

      },

      cancellationTimeMinutes: {

        type: Number,

        required: true

      }

    },

    /* ---------------- PAYOUT TRACKING ---------------- */

    payoutStatus: {

      type: String,

      enum: [

        "pending",

        "processing",

        "paid",

        "failed"

      ],

      default: "pending"

    },

    payoutDate: {

      type: Date

    },

    notes: {

      type: String

    },


  },

  {

    timestamps: true

  }

);

const PayoutModel =

  mongoose.models.Payout ||

  mongoose.model(

    "Payout",

    payoutSchema

  );

export default PayoutModel;