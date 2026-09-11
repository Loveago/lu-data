-- ResultsCheckerPurchase + Setting models
CREATE TYPE "ResultsCheckerExamType" AS ENUM ('WAEC', 'BECE');
CREATE TYPE "ResultsCheckerStatus" AS ENUM ('PAID', 'DELIVERED');

CREATE TABLE "ResultsCheckerPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "examType" "ResultsCheckerExamType" NOT NULL,
    "phone" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "ResultsCheckerStatus" NOT NULL DEFAULT 'PAID',
    "paymentProvider" TEXT NOT NULL DEFAULT 'paystack',
    "paymentReference" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResultsCheckerPurchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

CREATE UNIQUE INDEX "ResultsCheckerPurchase_paymentReference_key" ON "ResultsCheckerPurchase"("paymentReference");

ALTER TABLE "ResultsCheckerPurchase" ADD CONSTRAINT "ResultsCheckerPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
