-- CreateEnum
CREATE TYPE "AfaStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED');

-- CreateTable
CREATE TABLE "AfaRegistration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "dateOfBirth" TEXT NOT NULL,
    "ghanaCardNumber" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "status" "AfaStatus" NOT NULL DEFAULT 'PENDING',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AfaRegistration_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AfaRegistration" ADD CONSTRAINT "AfaRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
