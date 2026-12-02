-- =====================================================================
-- USUÁRIOS DO MYSQL - Cog Solutions
-- Rodar como root na Máquina 1 (banco), DEPOIS do MonitoramentoCogumelo.sql.
--
-- Cada usuário só pode entrar a partir do IP da máquina que vai usá-lo
-- e só tem as permissões que precisa (princípio do menor privilégio).
--
--   Máquina 1 - banco ....... 10.10.10.10  (Rede NAT "cog-rede" do VirtualBox)
--   Máquina 2 - aplicação ... 10.10.10.20  (site + API do Arduino)
--   Windows (Workbench) ..... chega como 10.0.2.2 (gateway da placa NAT, via 127.0.0.1:3307)
--
-- ATENÇÃO: troque as senhas abaixo antes de rodar e NÃO suba as senhas
-- reais para o GitHub (elas ficam só no .env da Máquina 2).
-- O MySQL da VM usa validate_password MEDIUM: mínimo 8 caracteres, com
-- maiúscula, minúscula, número e caractere especial (senão dá erro 1819).
-- =====================================================================

-- Site / dashboard: lê e grava dados, mas não altera a estrutura do banco
DROP USER IF EXISTS 'site_app'@'10.10.10.20';
CREATE USER 'site_app'@'10.10.10.20' IDENTIFIED BY 'TROQUE_SENHA_SITE';
GRANT SELECT, INSERT, UPDATE, DELETE ON cog_solutions.* TO 'site_app'@'10.10.10.20';

-- API do Arduino (dat-acqu-ino): só pode inserir leituras
DROP USER IF EXISTS 'api_arduino'@'10.10.10.20';
CREATE USER 'api_arduino'@'10.10.10.20' IDENTIFIED BY 'TROQUE_SENHA_ARDUINO';
GRANT INSERT ON cog_solutions.Leitura TO 'api_arduino'@'10.10.10.20';

-- Administração pelo MySQL Workbench do Windows (scripts, prints, manutenção)
DROP USER IF EXISTS 'cog_admin'@'10.0.2.2';
CREATE USER 'cog_admin'@'10.0.2.2' IDENTIFIED BY 'TROQUE_SENHA_ADMIN';
GRANT ALL PRIVILEGES ON cog_solutions.* TO 'cog_admin'@'10.0.2.2';

-- Conferência
SELECT user, host FROM mysql.user WHERE user IN ('site_app', 'api_arduino', 'cog_admin');
SHOW GRANTS FOR 'site_app'@'10.10.10.20';
SHOW GRANTS FOR 'api_arduino'@'10.10.10.20';
SHOW GRANTS FOR 'cog_admin'@'10.0.2.2';
