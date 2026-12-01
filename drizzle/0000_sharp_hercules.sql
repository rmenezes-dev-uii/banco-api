CREATE TABLE `audit_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer,
	`acao` text NOT NULL,
	`entidade` text,
	`entidade_id` integer,
	`ip` text,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_audit_usuario_data` ON `audit_logs` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `beneficiarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`nome` text NOT NULL,
	`banco` text NOT NULL,
	`agencia` text NOT NULL,
	`numero_conta` text NOT NULL,
	`apelido` text,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_beneficiarios_usuario` ON `beneficiarios` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `cartoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`conta_id` integer NOT NULL,
	`ultimos4` text NOT NULL,
	`bandeira` text NOT NULL,
	`validade` text NOT NULL,
	`status` text DEFAULT 'ATIVO' NOT NULL,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`conta_id`) REFERENCES `contas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `contas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer,
	`tipo_conta_id` integer NOT NULL,
	`agencia` text NOT NULL,
	`numero` text NOT NULL,
	`saldo_centavos` integer DEFAULT 0 NOT NULL,
	`versao` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'ATIVA' NOT NULL,
	`eh_conta_interna` integer DEFAULT false NOT NULL,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tipo_conta_id`) REFERENCES `tipos_contas`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ck_contas_saldo_nao_negativo" CHECK("contas"."eh_conta_interna" = 1 OR "contas"."saldo_centavos" >= 0)
);
--> statement-breakpoint
CREATE INDEX `idx_contas_usuario` ON `contas` (`usuario_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_contas_agencia_numero` ON `contas` (`agencia`,`numero`);--> statement-breakpoint
CREATE TABLE `emprestimos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`conta_id` integer NOT NULL,
	`valor_centavos` integer NOT NULL,
	`taxa_mensal_bps` integer NOT NULL,
	`parcelas` integer NOT NULL,
	`status` text DEFAULT 'SOLICITADO' NOT NULL,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`conta_id`) REFERENCES `contas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `enderecos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`logradouro` text NOT NULL,
	`numero` text NOT NULL,
	`complemento` text,
	`cidade` text NOT NULL,
	`uf` text NOT NULL,
	`cep` text NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lancamentos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`transacao_id` integer NOT NULL,
	`conta_id` integer NOT NULL,
	`natureza` text NOT NULL,
	`valor_centavos` integer NOT NULL,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`transacao_id`) REFERENCES `transacoes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`conta_id`) REFERENCES `contas`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ck_lancamentos_valor_positivo" CHECK("lancamentos"."valor_centavos" > 0)
);
--> statement-breakpoint
CREATE INDEX `idx_lancamentos_conta_data` ON `lancamentos` (`conta_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `idx_lancamentos_transacao` ON `lancamentos` (`transacao_id`);--> statement-breakpoint
CREATE TABLE `tipos_contas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`descricao` text,
	`limite_cheque_especial_centavos` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tipos_contas_nome_unique` ON `tipos_contas` (`nome`);--> statement-breakpoint
CREATE TABLE `transacoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`chave_idempotencia` text NOT NULL,
	`status` text DEFAULT 'CONCLUIDA' NOT NULL,
	`descricao` text,
	`transacao_origem_id` integer,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transacoes_chave_idempotencia_unique` ON `transacoes` (`chave_idempotencia`);--> statement-breakpoint
CREATE INDEX `idx_transacoes_criado_em` ON `transacoes` (`criado_em`);--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`cpf` text NOT NULL,
	`email` text NOT NULL,
	`senha_hash` text NOT NULL,
	`papel` text DEFAULT 'CLIENTE' NOT NULL,
	`criado_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_cpf_unique` ON `usuarios` (`cpf`);--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_email_unique` ON `usuarios` (`email`);