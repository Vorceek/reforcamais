-- CreateEnum
CREATE TYPE "Perfil" AS ENUM ('TUTOR', 'RESPONSAVEL');

-- CreateEnum
CREATE TYPE "ModalidadeAceita" AS ENUM ('PRESENCIAL', 'ONLINE', 'QUALQUER');

-- CreateEnum
CREATE TYPE "StatusPedido" AS ENUM ('ABERTO', 'ACEITO', 'CANCELADO');

-- AlterTable
ALTER TABLE "Aluno" ADD COLUMN     "responsavelId" INTEGER;

-- AlterTable
ALTER TABLE "Tutor" ADD COLUMN     "perfil" "Perfil" NOT NULL DEFAULT 'TUTOR';

-- CreateTable
CREATE TABLE "PedidoAula" (
    "id" SERIAL NOT NULL,
    "alunoId" INTEGER NOT NULL,
    "disciplina" TEXT NOT NULL,
    "descricao" TEXT,
    "modalidadeAceita" "ModalidadeAceita" NOT NULL,
    "disponibilidade" TEXT NOT NULL,
    "status" "StatusPedido" NOT NULL DEFAULT 'ABERTO',
    "tutorId" INTEGER,
    "aulaId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PedidoAula_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PedidoAula_aulaId_key" ON "PedidoAula"("aulaId");

-- AddForeignKey
ALTER TABLE "Aluno" ADD CONSTRAINT "Aluno_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Tutor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoAula" ADD CONSTRAINT "PedidoAula_alunoId_fkey" FOREIGN KEY ("alunoId") REFERENCES "Aluno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoAula" ADD CONSTRAINT "PedidoAula_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "Tutor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoAula" ADD CONSTRAINT "PedidoAula_aulaId_fkey" FOREIGN KEY ("aulaId") REFERENCES "Aula"("id") ON DELETE SET NULL ON UPDATE CASCADE;
