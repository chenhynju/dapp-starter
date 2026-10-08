-- CreateEnum
CREATE TYPE "CommonStatus" AS ENUM ('NORMAL', 'DISABLED');

-- CreateEnum
CREATE TYPE "ShowHide" AS ENUM ('SHOW', 'HIDE');

-- CreateEnum
CREATE TYPE "MenuType" AS ENUM ('DIR', 'MENU', 'BUTTON');

-- CreateEnum
CREATE TYPE "DataScope" AS ENUM ('ALL', 'SELF');

-- CreateEnum
CREATE TYPE "OAuthProvider" AS ENUM ('GOOGLE', 'GITHUB');

-- CreateEnum
CREATE TYPE "OrgStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REMOVED');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "TxStatus" AS ENUM ('SUBMITTED', 'CONFIRMED', 'FAILED');

-- CreateTable
CREATE TABLE "sys_user" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT,
    "name" TEXT NOT NULL,
    "avatar_url" TEXT,
    "status" "CommonStatus" NOT NULL DEFAULT 'NORMAL',
    "is_platform_admin" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sys_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_user_oauth" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "provider" "OAuthProvider" NOT NULL,
    "provider_user_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_user_oauth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_email_verification_token" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_email_verification_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_password_reset_token" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_password_reset_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web3_wallet" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "address" TEXT NOT NULL,
    "label" TEXT,
    "nonce" TEXT,
    "nonce_expires_at" TIMESTAMP(3),
    "last_connected_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web3_wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "OrgStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "org_organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_membership" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" "MemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_menu" (
    "id" TEXT NOT NULL,
    "parent_id" TEXT,
    "menu_name" TEXT NOT NULL,
    "type" "MenuType" NOT NULL DEFAULT 'MENU',
    "order_num" INTEGER NOT NULL DEFAULT 0,
    "path" TEXT,
    "component" TEXT,
    "query" TEXT,
    "route_name" TEXT,
    "is_frame" BOOLEAN NOT NULL DEFAULT false,
    "is_cache" BOOLEAN NOT NULL DEFAULT false,
    "visible" "ShowHide" NOT NULL DEFAULT 'SHOW',
    "status" "CommonStatus" NOT NULL DEFAULT 'NORMAL',
    "perms" TEXT,
    "icon" TEXT DEFAULT '#',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_menu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_role" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT,
    "name" TEXT NOT NULL,
    "role_key" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "data_scope" "DataScope" NOT NULL DEFAULT 'SELF',
    "status" "CommonStatus" NOT NULL DEFAULT 'NORMAL',
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_role_menu" (
    "role_id" TEXT NOT NULL,
    "menu_id" TEXT NOT NULL,

    CONSTRAINT "sys_role_menu_pkey" PRIMARY KEY ("role_id","menu_id")
);

-- CreateTable
CREATE TABLE "org_membership_role" (
    "membership_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,

    CONSTRAINT "org_membership_role_pkey" PRIMARY KEY ("membership_id","role_id")
);

-- CreateTable
CREATE TABLE "org_invitation" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "invited_by" TEXT NOT NULL,
    "accepted_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMP(3),

    CONSTRAINT "org_invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chain_chain" (
    "id" TEXT NOT NULL,
    "chain_id" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ETH',
    "rpc_url" TEXT,
    "explorer_url" TEXT,
    "testnet" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" "CommonStatus" NOT NULL DEFAULT 'NORMAL',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chain_chain_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onchain_contract" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "chain_id" INTEGER NOT NULL,
    "address" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "abi" JSONB,
    "symbol" TEXT,
    "watch" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onchain_contract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onchain_transaction" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "chain_id" INTEGER NOT NULL,
    "contract_id" TEXT,
    "hash" TEXT NOT NULL,
    "from_address" TEXT NOT NULL,
    "to_address" TEXT,
    "function_name" TEXT,
    "args" JSONB,
    "value" BIGINT NOT NULL DEFAULT 0,
    "gas_used" BIGINT,
    "gas_price" BIGINT,
    "block_number" BIGINT,
    "status" "TxStatus" NOT NULL DEFAULT 'SUBMITTED',
    "failure_reason" TEXT,
    "created_by" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMP(3),

    CONSTRAINT "onchain_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_oper_log" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "actor_id" TEXT,
    "title" TEXT NOT NULL,
    "business_type" INTEGER NOT NULL DEFAULT 0,
    "method" TEXT,
    "request_method" TEXT,
    "action" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" TEXT,
    "before_value" JSONB,
    "after_value" JSONB,
    "trace_id" TEXT NOT NULL,
    "ip" TEXT,
    "status" INTEGER NOT NULL DEFAULT 0,
    "cost_time" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_oper_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_outbox" (
    "id" TEXT NOT NULL,
    "aggregate_type" TEXT NOT NULL,
    "aggregate_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "sys_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sys_user_email_key" ON "sys_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sys_user_oauth_provider_provider_user_id_key" ON "sys_user_oauth"("provider", "provider_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_email_verification_token_token_hash_key" ON "sys_email_verification_token"("token_hash");

-- CreateIndex
CREATE INDEX "sys_email_verification_token_user_id_idx" ON "sys_email_verification_token"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_password_reset_token_token_hash_key" ON "sys_password_reset_token"("token_hash");

-- CreateIndex
CREATE INDEX "sys_password_reset_token_user_id_idx" ON "sys_password_reset_token"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "web3_wallet_address_key" ON "web3_wallet"("address");

-- CreateIndex
CREATE INDEX "web3_wallet_user_id_idx" ON "web3_wallet"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_organization_slug_key" ON "org_organization"("slug");

-- CreateIndex
CREATE INDEX "org_membership_organization_id_status_idx" ON "org_membership"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "org_membership_organization_id_user_id_key" ON "org_membership"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "sys_menu_parent_id_idx" ON "sys_menu"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_role_organization_id_role_key_key" ON "sys_role"("organization_id", "role_key");

-- CreateIndex
CREATE INDEX "org_membership_role_role_id_idx" ON "org_membership_role"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_invitation_token_hash_key" ON "org_invitation"("token_hash");

-- CreateIndex
CREATE INDEX "org_invitation_organization_id_email_idx" ON "org_invitation"("organization_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "chain_chain_chain_id_key" ON "chain_chain"("chain_id");

-- CreateIndex
CREATE UNIQUE INDEX "chain_chain_slug_key" ON "chain_chain"("slug");

-- CreateIndex
CREATE INDEX "onchain_contract_organization_id_idx" ON "onchain_contract"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "onchain_contract_organization_id_chain_id_address_key" ON "onchain_contract"("organization_id", "chain_id", "address");

-- CreateIndex
CREATE INDEX "onchain_transaction_organization_id_submitted_at_idx" ON "onchain_transaction"("organization_id", "submitted_at" DESC);

-- CreateIndex
CREATE INDEX "onchain_transaction_status_idx" ON "onchain_transaction"("status");

-- CreateIndex
CREATE UNIQUE INDEX "onchain_transaction_chain_id_hash_key" ON "onchain_transaction"("chain_id", "hash");

-- CreateIndex
CREATE INDEX "sys_oper_log_organization_id_created_at_idx" ON "sys_oper_log"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "sys_oper_log_resource_type_resource_id_idx" ON "sys_oper_log"("resource_type", "resource_id");

-- CreateIndex
CREATE INDEX "sys_outbox_status_created_at_idx" ON "sys_outbox"("status", "created_at");

-- AddForeignKey
ALTER TABLE "sys_user_oauth" ADD CONSTRAINT "sys_user_oauth_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_email_verification_token" ADD CONSTRAINT "sys_email_verification_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_password_reset_token" ADD CONSTRAINT "sys_password_reset_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web3_wallet" ADD CONSTRAINT "web3_wallet_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_membership" ADD CONSTRAINT "org_membership_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "org_organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_membership" ADD CONSTRAINT "org_membership_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_menu" ADD CONSTRAINT "sys_menu_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "sys_menu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role" ADD CONSTRAINT "sys_role_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "org_organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role_menu" ADD CONSTRAINT "sys_role_menu_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role_menu" ADD CONSTRAINT "sys_role_menu_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "sys_menu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_membership_role" ADD CONSTRAINT "org_membership_role_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "org_membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_membership_role" ADD CONSTRAINT "org_membership_role_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_invitation" ADD CONSTRAINT "org_invitation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "org_organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_invitation" ADD CONSTRAINT "org_invitation_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_invitation" ADD CONSTRAINT "org_invitation_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "sys_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_invitation" ADD CONSTRAINT "org_invitation_accepted_by_fkey" FOREIGN KEY ("accepted_by") REFERENCES "sys_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onchain_contract" ADD CONSTRAINT "onchain_contract_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "org_organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onchain_contract" ADD CONSTRAINT "onchain_contract_chain_id_fkey" FOREIGN KEY ("chain_id") REFERENCES "chain_chain"("chain_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onchain_transaction" ADD CONSTRAINT "onchain_transaction_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "org_organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onchain_transaction" ADD CONSTRAINT "onchain_transaction_chain_id_fkey" FOREIGN KEY ("chain_id") REFERENCES "chain_chain"("chain_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onchain_transaction" ADD CONSTRAINT "onchain_transaction_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "onchain_contract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_oper_log" ADD CONSTRAINT "sys_oper_log_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "org_organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_oper_log" ADD CONSTRAINT "sys_oper_log_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "sys_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
